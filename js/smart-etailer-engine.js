/**
 * ==========================================================================
 * AAROGYAM SMART eTAILER (MISSION ₹8,19,250) - CORE GAMING & BUSINESS ENGINE
 * Offline-First PWA | Zero Egress Midnight Batch Sync | 15-Day Dual Closing
 * Version: 4.0 (Robust Tab Switching, Responsive Dual Theme & Live Custom Plans)
 * ==========================================================================
 */

(function (window, document) {
  'use strict';

  // -------------------------------------------------------------
  // 1. CONSTANTS & INITIAL STATE
  // -------------------------------------------------------------
  const STORAGE_KEY_VAULT = 'AAROGYAM_ETAILER_VAULT_V1';
  const SUPABASE_URL = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';

  // -------------------------------------------------------------
  // CORE SESSION & USER RESOLUTION HELPERS (MANAS PROTOCOL)
  // -------------------------------------------------------------
  // Universal 10-Digit Mobile Sanitizer (+91, leading 0, spaces, dashes auto-clean)
  function sanitize10DigitMobile(raw) {
    if (!raw) return '';
    let str = String(raw).trim();
    let digits = str.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) {
      digits = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith('0')) {
      digits = digits.slice(1);
    } else if (digits.length > 10) {
      if (digits.startsWith('91') && digits.length === 12) {
        digits = digits.slice(2);
      } else {
        digits = digits.slice(-10);
      }
    }
    return digits.slice(0, 10);
  }

  function getUserMobile() {
    try {
      if (window.getMobile && typeof window.getMobile === 'function') {
        const m = window.getMobile();
        const c = sanitize10DigitMobile(m);
        if (c) return c;
      }
      if (window.V1_SESSION && typeof window.V1_SESSION.getMobile === 'function') {
        const m = window.V1_SESSION.getMobile();
        const c = sanitize10DigitMobile(m);
        if (c) return c;
      }
      if (window.AISession && typeof window.AISession.getMobile === 'function') {
        const m = window.AISession.getMobile();
        const c = sanitize10DigitMobile(m);
        if (c) return c;
      }
      if (window.getCurrentUser && typeof window.getCurrentUser === 'function') {
        const u = window.getCurrentUser();
        if (u && (u.mobile || u.phone)) {
          const c = sanitize10DigitMobile(u.mobile || u.phone);
          if (c) return c;
        }
      }
      const userKeys = ['AI_PROFILE', 'AI_USER', 'UCAS_USER', 'aarogyam_user_profile', 'aarogyam_auth_user'];
      for (const k of userKeys) {
        const val = localStorage.getItem(k);
        if (val) {
          try {
            const u = JSON.parse(val);
            const rawMob = u.mobile || u.phone || (u.user_metadata && u.user_metadata.mobile) || '';
            const c = sanitize10DigitMobile(rawMob);
            if (c) return c;
          } catch (_) { }
        }
      }
      const rawStored = localStorage.getItem('aim_user_mobile') || localStorage.getItem('user_mobile') || localStorage.getItem('mobile') || '';
      return sanitize10DigitMobile(rawStored);
    } catch (_) {
      return '';
    }
  }

  function getUserDisplayName() {
    try {
      if (window.getCurrentUser && typeof window.getCurrentUser === 'function') {
        const u = window.getCurrentUser();
        if (u && (u.full_name || u.name)) return u.full_name || u.name;
      }
      const userKeys = ['AI_PROFILE', 'AI_USER', 'UCAS_USER', 'aarogyam_user_profile', 'aarogyam_auth_user'];
      for (const k of userKeys) {
        const val = localStorage.getItem(k);
        if (val) {
          try {
            const u = JSON.parse(val);
            const n = u.full_name || u.name || (u.user_metadata && u.user_metadata.full_name) || '';
            if (n) return n;
          } catch (_) { }
        }
      }
      return 'लीडर साथी';
    } catch (_) {
      return 'लीडर साथी';
    }
  }


  let catalogData = null;
  let activeCategory = 'agri';
  let selectedProblem = null;
  let audioPlayer = (typeof Audio !== 'undefined') ? new Audio() : null;
  let currentPlayingLessonId = null;
  let careerLadderData = null;
  let activeAudioCategory = 'all';
  let pendingAudioLesson = null;

  // 16 Full Masterclass Audio Lessons (5 Company Heritage + 11 Product Masterclasses)
  const DEFAULT_AUDIO_LESSONS = [
    {
      "id": "al_company_profile",
      "category": "company",
      "title": "🏢 1. नेटसर्फ कंपनी प्रोफाइल & 25 साल की गौरवशाली विरासत (2000-2026)",
      "speaker": "संजय मालपानी (सीनियर लीडर)",
      "duration": "3:40 Min",
      "audio_url": "",
      "summary": "नमस्ते साथियों! नेटसर्फ डायरेक्ट भारत की सबसे पुरानी, सबसे सुरक्षित और 25 साल से लगातार सफल डायरेक्ट सेलिंग कंपनी है। नेटसर्फ की स्थापना सन 2000 में पुणे, महाराष्ट्र में हुई थी। कंपनी के पास अपनी खुद की वर्ल्ड-क्लास R&D लैब्स और हिमाचल व महाराष्ट्र में विशाल मैन्युफैक्चरिंग प्लांट्स हैं। कंपनी के पास 65 से ज्यादा 100% जैविक, पेटेंटेड और रिसर्च-बेस्ड प्रोडक्ट्स हैं। 25 लाख से ज्यादा संतुष्ट उपभोक्ता और लाखों करोड़पति लीडर्स नेटसर्फ की सबसे बड़ी ताकत हैं। शून्य कर्ज वाली यह कंपनी भारत सरकार के सभी डायरेक्ट सेलिंग नियमों का 100% पालन करती है।"
    },
    {
      "id": "al_company_rd_gmp",
      "category": "company",
      "title": "🧪 2. DSIR मान्यता प्राप्त R&D एवं वर्ल्ड-क्लास GMP फैक्ट्रियां",
      "speaker": "डॉ. अजय जोशी (चीफ साइंटिस्ट)",
      "duration": "3:15 Min",
      "audio_url": "",
      "summary": "साथियों, नेटसर्फ कोई ट्रेडिंग कंपनी नहीं है। नेटसर्फ के पास भारत सरकार के विज्ञान एवं प्रौद्योगिकी मंत्रालय (DSIR) से मान्यता प्राप्त अत्याधुनिक अनुसंधान केंद्र हैं। कंपनी के वैज्ञानिक पिछले 25 वर्षों से भारतीय मिट्टी, फसलों, पशुओं और मानव स्वास्थ्य पर गहन शोध करके 100% जैविक, नैनो-टेक्नोलॉजी आधारित फॉर्मूलेशन तैयार करते हैं। हमारे सभी उत्पाद हिमाचल के बद्दी और महाराष्ट्र के पुणे में स्थित WHO-GMP सर्टिफाइड प्लांट्स में बनते हैं, जहां स्वच्छता और शुद्धता का अंतरराष्ट्रीय स्तर पर परीक्षण होता है।"
    },
    {
      "id": "al_company_ethics_zero_debt",
      "category": "company",
      "title": "🛡️ 3. 100% लीगल, शून्य कर्ज एवं 25 साल की अटूट विश्वसनीयता",
      "speaker": "अमित गर्ग (लीगल हेड)",
      "duration": "2:55 Min",
      "audio_url": "",
      "summary": "डायरेक्ट सेलिंग में सबसे महत्वपूर्ण बात कंपनी की स्थिरता होती है। नेटसर्फ देश की उन गिनी-चुनी कंपनियों में से है, जिसके ऊपर 1 रुपये का भी बैंक कर्ज नहीं है। सन 2000 से लेकर आज 2026 तक, कंपनी ने हर महीने और हर 15 दिन में तय समय पर अपने डिस्ट्रीब्यूटर्स के बैंक खाते में पे-आउट ट्रांसफर किया है। कंपनी भारत सरकार के 'डायरेक्ट सेलिंग रूल्स 2021' और उपभोक्ता संरक्षण कानून का 100% पालन करती है। यहां आपका भविष्य, समय और मान-सम्मान पूरी तरह सुरक्षित है।"
    },
    {
      "id": "al_leader_mindset_rejection",
      "category": "company",
      "title": "🦁 4. लीडरशिप माइंडसेट: फील्ड में 'ना' (Rejection) को 'हां' में कैसे बदलें?",
      "speaker": "दिलीप बोरसे (टॉप अचीवर)",
      "duration": "3:30 Min",
      "audio_url": "",
      "summary": "साथियों, जब आप किसी किसान या ग्राहक के पास जाते हैं और वह मना करता है, तो निराश न हों! 'NO' का मतलब होता है 'Next Opportunity' यानी अगली संभावना। किसान केमिकल इसलिए इस्तेमाल करता है क्योंकि उसे जैविक के सही परिणामों का पता नहीं है। जब आप उसे विश्वास से रिजल्ट्स दिखाते हैं, 1-पंप का डेमो करते हैं या खाता बुक पर रिजल्ट की गारंटी देते हैं, तो वही ग्राहक आपका सबसे बड़ा प्रचारक बन जाता है। रोज़ 5 नए लोगों से मिलने का संकल्प लें — सफलता आपकी दासी बन जाएगी!"
    },
    {
      "id": "al_netsurf_plan_mastery",
      "category": "company",
      "title": "💼 5. शुक्रवार 15% रिटेल बोनस व ₹8,19,250 15-दिन कैपिंग का महामंत्र",
      "speaker": "दिलीप बोरसे (टॉप नेटसर्फ लीडर)",
      "duration": "4:15 Min",
      "audio_url": "",
      "summary": "साथियों, नेटसर्फ बिज़नेस प्लान भारत का सबसे पारदर्शी और अमीर बनाने वाला प्लान है। सबसे पहले हर शुक्रवार को रिटेल क्लोजिंग होती है। यदि आप हफ्ते में ₹8,000 की रिटेल सेल करते हैं, तो आपका 15% मैक्सिमम रिटेल डिस्काउंट अनलॉक हो जाता है। इसके बाद हर 15 दिन में टर्नओवर मैचिंग बोनस मिलता है। Team 1 और Team 2 से टर्नओवर मैच होने पर आपको 3% से 5% तक बाइनरी इनकम मिलती है। जब आपकी दोनों टीमों से 15 दिन में 81 लाख 92 हजार 500 रुपये का टर्नओवर मैच होता है, तो आपको 15 दिन का 8 लाख 19 हजार 250 रुपये का कैपिंग चेक मिलता है!"
    },
    {
      "id": "al_prod_stimrich",
      "category": "biofit",
      "title": "🌾 6. बायोफिट स्टीमरिच (Stimrich) — पौधों का ग्रोथ व पैदावार बूस्टर",
      "speaker": "सुभाष शर्मा (एग्रीकल्चर एक्सपर्ट)",
      "duration": "3:20 Min",
      "audio_url": "",
      "summary": "स्टीमरिच पौधों के लिए एक संपूर्ण जैविक टॉनिक है। यह पौधों में प्रकाश संश्लेषण की क्रिया को तेज करता है, जिससे पौधे अधिक भोजन बनाते हैं। इसका स्प्रे करने से 3 दिन में नई शाखाएं, कल्ले और कोपलें फूटती हैं। फूल अवस्था में स्प्रे करने से फूल झड़ने से रुकते हैं और फलों का आकार 25 से 30% बड़ा व वजनदार होता है। खुराक: मात्र 20ml से 25ml प्रति 15 लीटर पंप। हर फसल में 2 से 3 बार इसका स्प्रे करवाएं और किसान को 25% अधिक उपज दिलाएं।"
    },
    {
      "id": "al_prod_bio99",
      "category": "biofit",
      "title": "💧 7. बायोफिट बायो-99 (Bio99) — 100% सिलिकॉन स्प्रेडर, स्टीकर व एक्टिवेटर",
      "speaker": "सुभाष शर्मा (एग्रीकल्चर एक्सपर्ट)",
      "duration": "3:10 Min",
      "audio_url": "",
      "summary": "बायो-99 कोई साधारण गोंद नहीं, बल्कि 100% शुद्ध सिलिकॉन बेस्ड नॉन-आयनिक एक्टिवेटर है। जब आप किसी भी कीटनाशक, फंगीसाइड या टॉनिक के साथ बायो-99 मिलाते हैं, तो यह पानी के पृष्ठ तनाव को तोड़कर दवा की एक बूंद को पूरे पत्ते पर महीन परत में फैला देता है। यह दवा को 10 सेकंड में पत्ते की नसों के अंदर पहुंचा देता है, जिससे स्प्रे के 15 मिनट बाद बारिश आने पर भी दवा नहीं धुलती। खुराक: मात्र 5ml प्रति 15 लीटर पंप।"
    },
    {
      "id": "al_prod_set_npk",
      "category": "biofit",
      "title": "🌱 8. बायोफिट सेट (Set) — मिट्टी सुधारक, खारापन निवारक व केंचुआ जाग्रत",
      "speaker": "सुभाष शर्मा (एग्रीकल्चर एक्सपर्ट)",
      "duration": "3:15 Min",
      "audio_url": "",
      "summary": "लगातार रासायनिक खाद डालने से हमारी उपजाऊ जमीन कड़क और पथरीली हो चुकी है। बायोफिट सेट (Set) मिट्टी का प्राकृतिक कंडीशनर है। इसमें मौजूद लाभकारी सूक्ष्मजीव और कार्बनिक तत्व जमीन के कड़ेपन को तोड़कर उसे भुरभुरा और हवादार बनाते हैं। यह मिट्टी के पीएच मान (खारेपन) को संतुलित करता है और जमीन में सुप्त पड़े देशी केंचुओं को सक्रिय करता है। 1 लीटर सेट प्रति एकड़ सिंचाई के साथ देने से रासायनिक खाद की 25% तक बचत होती है।"
    },
    {
      "id": "al_prod_wrapup",
      "category": "biofit",
      "title": "🍄 9. बायोफिट रैपअप (Wrapup) — फफूंद, उकठा व जड़ गलन का अभेद्य कवच",
      "speaker": "सुभाष शर्मा (एग्रीकल्चर एक्सपर्ट)",
      "duration": "3:00 Min",
      "audio_url": "",
      "summary": "रैपअप पौधों को फंगस, बैक्टीरिया और वायरल रोगों से बचाने का अद्वितीय जैव-नियंत्रक है। जब रैपअप का स्प्रे किया जाता है, तो यह पौधे के पत्तों और तने पर एक अदृश्य, पारदर्शी जैविक सुरक्षा कवच बना देता है। हवा में उड़ते हुए हानिकारक फंगस के बीजाणु पौधे के संपर्क में नहीं आ पाते। जड़ गलन और उकठा रोग में रैपअप की ड्रेंचिंग करने से 48 घंटे में फफूंद का फैलाव रुक जाता है। खुराक: 30ml प्रति पंप।"
    },
    {
      "id": "al_prod_intact_bio303",
      "category": "biofit",
      "title": "🐛 10. बायोफिट इंटैक्ट (Intact) & बायो-आर 303 — जैविक कीट एवं इल्ली काल",
      "speaker": "सुभाष शर्मा (एग्रीकल्चर एक्सपर्ट)",
      "duration": "3:10 Min",
      "audio_url": "",
      "summary": "इंटैक्ट और बायो-आर 303 रस चूसक कीटों जैसे थ्रिप्स, सफेद मक्खी, माहू और सभी प्रकार की इल्लियों का 100% जैविक समाधान हैं। रासायनिक जहर कीटों के साथ मित्र कीटों को भी मार देते हैं और फसल में जहरीला अंश छोड़ते हैं। इंटैक्ट कीट के तंत्रिका तंत्र और पाचन तंत्र पर असर करता है, जिससे कीट का भोजन तुरंत बंद हो जाता है और 48 घंटे में वह खत्म हो जाता है। यह जैविक प्रमाणीकरण युक्त सुरक्षित फॉर्मूला है। खुराक: 30ml इंटैक्ट + 5ml बायो99।"
    },
    {
      "id": "al_prod_cfc_plus",
      "category": "cfc",
      "title": "🐄 11. सीएफसी प्लस (CFC Plus) — दुग्ध वृद्धि, फैट/मलाई व प्रजनन संजीवनी",
      "speaker": "राजेश पटेल (डेयरी कंसलटेंट)",
      "duration": "3:30 Min",
      "audio_url": "",
      "summary": "पशुपालकों के लिए सीएफसी प्लस वरदान है। इसमें प्रीबायोटिक, प्रोबायोटिक, 22 चेलेटेड मिनरल्स, शतावरी, मेथी और विटामिन्स हैं। रोज सुबह-शाम 5 से 10 ग्राम दाने में मिलाकर देने से 7 दिन में दूध 1 से 1.5 लीटर बढ़ता है, डेयरी में फैट 0.5 से 1.2 डिग्री ज्यादा आता है, और जो पशु बार-बार खाली रह जाते हैं, वे 30 दिन में सही समय पर गाभिन ठहरते हैं। ₹8 का रोज का खर्च और ₹50 का अतिरिक्त मुनाफा!"
    },
    {
      "id": "al_prod_joint_care",
      "category": "naturamore",
      "title": "🦵 12. नेचुरामोर जॉइंट केयर (Joint Care) — घुटनों के दर्द व कार्टिलेज का पुनर्निर्माण",
      "speaker": "डॉ. अनिल वर्मा (आयुर्वेद विशेषज्ञ)",
      "duration": "3:15 Min",
      "audio_url": "",
      "summary": "उम्र बढ़ने या पोषण की कमी से जब घुटनों का कार्टिलेज और साइनोवियल फ्लूइड (ग्रीस) घिस जाता है, तो हड्डियां आपस में टकराकर दर्द और सूजन पैदा करती हैं। नेचुरामोर जॉइंट केयर में प्राकृतिक ग्लूकोसामाइन, सलाई गुग्गुल, रास्ना और अश्वगंधा है। यह कार्टिलेज को दोबारा पोषण देकर लचीला बनाता है और बिना किसी पेनकिलर के दर्द व सूजन में 15 दिनों में स्थायी आराम दिलाता है। खुराक: 1 कैप्सूल सुबह-शाम भोजन के बाद।"
    },
    {
      "id": "al_prod_naturamore_powder",
      "category": "naturamore",
      "title": "💊 13. नेचुरामोर न्यूट्रिशन पाउडर — संपूर्ण परिवार स्वास्थ्य, इम्युनिटी व स्टैमिना",
      "speaker": "डॉ. अनिल वर्मा (आयुर्वेद विशेषज्ञ)",
      "duration": "3:25 Min",
      "audio_url": "",
      "summary": "नेचुरामोर पाउडर भारत का सबसे भरोसेमंद 100% शाकाहारी न्यूट्रिशन है। इसमें 13 आवश्यक विटामिन्स, 10 मिनरल्स, ओमेगा 3 DHA, एलोवेरा और अश्वगंधा का अनूठा संतुलन है। यह शरीर की रोग प्रतिरोधक क्षमता बढ़ाता है, दिनभर स्फूर्ति रखता है और पोषण की कमियों को पूरा करता है। पुरुषों के लिए नेचुरामोर प्लस, महिलाओं के लिए फॉर विमेन (शतावरी युक्त), बच्चों के लिए स्वादिष्ट चॉकलेट कुकी फ्लेवर में उपलब्ध है।"
    },
    {
      "id": "al_prod_easy_detox",
      "category": "naturamore",
      "title": "🍵 14. नेचुरामोर ईजी डिटॉक्स (Easy Detox) — आंतों की सफाई, लिवर स्वास्थ्य व गैस मुक्ति",
      "speaker": "डॉ. अनिल वर्मा (आयुर्वेद विशेषज्ञ)",
      "duration": "3:05 Min",
      "audio_url": "",
      "summary": "आयुर्वेद का नियम है: 90% बीमारियां पेट और आंतों की गंदगी से पैदा होती हैं। जब पेट में मल सड़ता है तो गैस, एसिडिटी, मोटापा और लिवर पर चर्बी चढ़ती है। ईजी डिटॉक्स में त्रिफला, सनाय, कुटकी और हरीतकी है। रात को 1 गोली लेने से यह आंतों में वर्षों से जमे टॉक्सिन्स को बिना मरोड़ के बाहर निकाल देता है। यह आंतों के प्राकृतिक बैक्टीरिया को सुरक्षित रखता है और सुबह एकदम हल्का, तरोताजा पेट देता है।"
    },
    {
      "id": "al_prod_herbs_face_skin",
      "category": "herbs_more",
      "title": "✨ 15. हर्ब्स एंड मोर विटामिन थेरेपी — कील-मुंहासे, पिगमेंटेशन व नेचुरल स्किन ग्लो",
      "speaker": "मीनाक्षी राव (ब्यूटी कंसलटेंट)",
      "duration": "3:10 Min",
      "audio_url": "",
      "summary": "हर्ब्स एंड मोर विटामिन थेरेपी रेंज त्वचा को भीतर से पोषण देती है। नीम और हल्दी फेस वॉश त्वचा से हानिकारक बैक्टीरिया और अतिरिक्त तेल हटाकर पिंपल्स को ठीक करता है। विटामिन B3 और E युक्त डे क्रीम त्वचा को धूप से बचाकर झाइयों और काले धब्बों को हल्का करती है। नाइट क्रीम सोते समय स्किन सेल्स को रिपेयर करके चेहरे पर प्राकृतिक दमक और कसाव लाती है। यह 100% पैराबेन-मुक्त व सल्फेट-मुक्त सुरक्षित फॉर्मूला है।"
    },
    {
      "id": "al_prod_herbs_hair_care",
      "category": "herbs_more",
      "title": "💇 16. हर्ब्स एंड मोर हेयर केयर — बाल झड़ना, डैंड्रफ रोकथाम व जड़ों का पोषण",
      "speaker": "मीनाक्षी राव (ब्यूटी कंसलटेंट)",
      "duration": "2:55 Min",
      "audio_url": "",
      "summary": "बालों के झड़ने और डैंड्रफ का सबसे बड़ा कारण स्कैल्प में पोषण की कमी और फंगल इन्फेक्शन होता है। हर्ब्स एंड मोर नरिशिंग हेयर ऑयल भृंगराज, ब्राह्मी और आंवला से समृद्ध है जो बालों की जड़ों को मजबूत बनाता है। एंटी-डैंड्रफ शैम्पू टी-ट्री ऑयल से डैंड्रफ को जड़ से समाप्त करता है और हेयर सीरम बालों को रेशमी, मुलायम और चमकदार बनाता है। 15 दिन में बाल झड़ना 90% तक नियंत्रित हो जाता है।"
    },
    {
      "id": "al_tut_ebook_library",
      "category": "tutorial",
      "title": "📚 17. आरोग्यम ई-बुक & डिजिटल लाइब्रेरी गाइड (eBook & Guides Hub)",
      "speaker": "आरोग्यम टेक कोच",
      "duration": "3:10 Min",
      "audio_url": "",
      "summary": "नमस्ते साथियों! आरोग्यम डिजिटल ई-बुक लाइब्रेरी हर ई-टेलर का सबसे शक्तिशाली डिजिटल हथियार है। यहां आपको फसलों की संपूर्ण ऑर्गेनिक मार्गदर्शिका, पशुपालन दुग्ध वृद्धि गाइड, नेचुरामोर स्वास्थ्य डाइट चार्ट और हर्ब्स ब्यूटी कैटलॉग बिल्कुल मुफ्त पीडीएफ और डिजिटल फ्लिप-बुक के रूप में मिलते हैं। आप किसी भी ई-बुक को 1-टैप में पढ़ सकते हैं और सीधे अपने किसान या ग्राहक को WhatsApp पर शेयर कर सकते हैं। जब आप ग्राहक को लिखित ई-बुक भेजते हैं तो आपका विश्वास और अधिकार 10 गुना बढ़ जाता है और ऑर्डर तुरंत क्लोज होता है!"
    },
    {
      "id": "al_tut_mkt_engine",
      "category": "tutorial",
      "title": "🚀 18. मार्केटिंग इंजन & WhatsApp हुक्स स्टूडियो गाइड",
      "speaker": "आरोग्यम ग्रोथ एक्सपर्ट",
      "duration": "3:30 Min",
      "audio_url": "",
      "summary": "साथियों, मार्केटिंग इंजन आपके रोज़मर्रा के प्रचार को 100% ऑटोमेट करता है। इसमें 5 श्रेणियों के 50 से अधिक उच्च-रूपांतरणकारी WhatsApp हुक्स, किसान शायरी और स्टेटस मैसेज पहले से लिखे हुए हैं। बस श्रेणी चुनें, अपनी पसंद का हुक मैसेज सेलेक्ट करें और नीचे 'कॉपी' या सीधे 'WhatsApp शेयर' पर टैप करें। यह मैसेज आपके नाम, मोबाइल नंबर और रेफरल लिंक के साथ तैयार होकर जाता है। सुबह 7 से 9 बजे के बीच स्टेटस लगाने और किसानों के ग्रुप में भेजने से आपको रोजाना 3 से 5 नई लीड्स और कॉल्स मिलेंगी!"
    },
    {
      "id": "al_tut_survey_diagnosis",
      "category": "tutorial",
      "title": "🌾 19. 30-सेकंड स्मार्ट कंज्यूमर सर्वे & 1-क्लिक नुस्खा गाइड",
      "speaker": "आरोग्यम टेक कोच",
      "duration": "3:20 Min",
      "audio_url": "",
      "summary": "साथियों, जब भी आप किसी किसान या ग्राहक से मिलते हैं, तो आपको याद रखने की ज़रूरत नहीं है कि किस बीमारी में क्या देना है। 30-सेकंड स्मार्ट सर्वे खोलें, श्रेणी चुनें जैसे 'कृषि बायोफिट' या 'पशुपालन', और सामने दिख रही समस्या (जैसे पीलापन, उकठा या कम दूध) पर टैप करें। सिस्टम तुरंत सटीक 3 प्रोडक्ट्स का कॉम्बो, उनकी सही खुराक (Dose), बचत और उपयोग का तरीका स्क्रीन पर दिखा देता है। 'WhatsApp नुस्खा भेजें' पर टैप करते ही पूरा नुस्खा किसान के मोबाइल पर पहुंच जाता है!"
    },
    {
      "id": "al_tut_khata_autoship",
      "category": "tutorial",
      "title": "📖 20. ई-टेलर खाता बुक & ऑटोशिप 6th मंथ फ्री रडार मास्टरक्लास",
      "speaker": "आरोग्यम बिज़नेस कोच",
      "duration": "3:45 Min",
      "audio_url": "",
      "summary": "साथियों, यह मॉड्यूल आपके रिटेल मुनाफे को सुरक्षित करता है। जब भी आप किसी को प्रोडक्ट दें, '+ नई खाता एंट्री' में नाम, फोन और नकद/उधार राशि दर्ज करें। यह राशि सीधे आपके शुक्रवार के 15% रिटेल बोनस ट्रैकर में जुड़ती है। साथ ही ऑटोशिप रडार ट्रैक करता है कि कौन सा ग्राहक कितने महीनों से सामान ले रहा है। जैसे ही किसी ग्राहक के 5 महीने पूरे होते हैं, सिस्टम आपको ग्रीन अलर्ट देता है ताकि आप 6वें महीने उसे 100% मुफ़्त प्रोडक्ट गिफ्ट देकर जीवनभर का पक्का ग्राहक बना सकें!"
    }
  ];

  let publishedAudioLessons = DEFAULT_AUDIO_LESSONS;

  // Real-Time Audio Player State
  let audioState = {
    isPlaying: false,
    isPaused: false,
    currentTitle: '',
    currentSpeaker: '',
    currentTime: 0,
    totalDuration: 180, // estimated seconds
    timerInterval: null,
    speechUtterance: null
  };

  // Speech-to-Text Recognition State
  let voiceRecognition = null;
  let isVoiceRecording = false;

  // Default Vault State
  let vault = {
    user_mobile: '',
    distributor_name: 'प्रिय ई-टेलर',
    share_id: 'AI000004',
    level: 2,
    xp: 350,
    user_start_date: '2026-07-15',
    current_rank_id: 'rank_rock_star',
    completed_ranks: ['rank_pro_etailer'],
    income_logs: [
      { id: 'inc_1', cycle_name: '1-15 अगस्त 2026 (साइकल 1)', retail: 2400, matching: 3500, total: 5900, date: '2026-08-15' },
      { id: 'inc_2', cycle_name: '16-31 अगस्त 2026 (साइकल 2)', retail: 3800, matching: 6200, total: 10000, date: '2026-08-31' }
    ],
    target_income: 25000,
    custom_cycle_end_date: '',
    current_cycle_id: 'CYCLE_' + new Date().getFullYear() + '_' + (new Date().getMonth() + 1),
    friday_retail_total: 0,
    fortnight_turnover: 0,
    khata_records: [],
    todo_tasks: [
      { id: 'td_1', title: 'रामलाल जी को कॉल करें (सोयाबीन स्प्रे फीडबैक)', date: new Date().toISOString().split('T')[0], phone: '9826011223', done: false },
      { id: 'td_2', title: 'दिनेश जी से CFC आर्डर पर चर्चा करें', date: new Date().toISOString().split('T')[0], phone: '9826033445', done: false },
      { id: 'td_3', title: 'सुरेश जी को ई-टेलर बिज़नेस प्लान दिखाएं', date: new Date().toISOString().split('T')[0], phone: '9826055667', done: true }
    ],
    growth_history: [
      { cycle: 'साइकल 1', retail: 3400, turnover: 18000, consumers: 4 },
      { cycle: 'साइकल 2', retail: 5800, turnover: 42000, consumers: 9 },
      { cycle: 'साइकल 3', retail: 9200, turnover: 88000, consumers: 16 },
      { cycle: 'वर्तमान', retail: 12400, turnover: 145000, consumers: 24 }
    ],
    dsr_counters: {
      farmers_met: 3,
      plans_shown: 1,
      orders_closed: 2400,
      followups_done: 2,
      daily_score: 75,
      last_updated_date: new Date().toISOString().split('T')[0]
    },
    last_synced_at: null
  };

  // -------------------------------------------------------------
  // 2. THEME ENGINE (DARK / LUXURY LIGHT)
  // -------------------------------------------------------------
  function initTheme() {
    const savedTheme = localStorage.getItem('AI_THEME') || 'dark';
    applyTheme(savedTheme);
  }

  function applyTheme(theme) {
    if (!document || !document.body) return;
    if (theme === 'light') {
      document.body.classList.add('light-theme');
      if (document.documentElement) document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.body.classList.remove('light-theme');
      if (document.documentElement) document.documentElement.removeAttribute('data-theme');
    }
    updateThemeButtonUI();
  }

  function updateThemeButtonUI() {
    if (!document || !document.body) return;
    const isLight = document.body.classList.contains('light-theme');
    const iconEl = document.getElementById('themeToggleIcon');
    const labelEl = document.getElementById('themeToggleLabel');
    if (iconEl) iconEl.textContent = isLight ? '🌞' : '🌓';
    if (labelEl) labelEl.textContent = isLight ? 'Dark Mode' : 'Light Mode';
  }

  // -------------------------------------------------------------
  // 3. STORAGE & PROFILE ENGINE
  // -------------------------------------------------------------
  function loadLocalVault() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_VAULT);
      if (stored) {
        vault = Object.assign({}, vault, JSON.parse(stored));
      }
    } catch (e) {
      console.warn("Vault load error:", e);
    }
  }

  function saveLocalVault() {
    try {
      localStorage.setItem(STORAGE_KEY_VAULT, JSON.stringify(vault));
    } catch (e) {
      console.warn("Vault save error:", e);
    }
  }

  function initUserProfile() {
    try {
      const u = JSON.parse(localStorage.getItem('AI_USER') || localStorage.getItem('AI_PROFILE') || '{}');
      if (u.mobile || u.phone) vault.user_mobile = u.mobile || u.phone;
      if (u.full_name || u.name) vault.distributor_name = u.full_name || u.name;
      if (u.share_id) vault.share_id = u.share_id;
    } catch (e) { }

    try {
      const adminConfig = JSON.parse(localStorage.getItem('AI_ADMIN_SMART_ETAILER_CONFIG') || '{}');
      if (adminConfig.official_cycle_end_date && !vault.custom_cycle_end_date) {
        vault.custom_cycle_end_date = adminConfig.official_cycle_end_date.split('T')[0];
      }
      if (adminConfig.announcement_ticker) {
        const tickerEl = document.getElementById('liveAnnouncementTicker');
        if (tickerEl) tickerEl.textContent = adminConfig.announcement_ticker;
      }
      if (adminConfig.page_title) {
        const pageTitleEl = document.getElementById('pageMainHeading');
        if (pageTitleEl) pageTitleEl.textContent = adminConfig.page_title;
      }
    } catch (e) { }

    saveLocalVault();

    const nameEl = document.getElementById('hudDistributorName');
    const mobileEl = document.getElementById('hudDistributorMobile');
    const levelEl = document.getElementById('hudLevelBadge');
    if (nameEl) nameEl.textContent = vault.distributor_name;
    if (mobileEl) mobileEl.textContent = vault.user_mobile ? `📱 ${vault.user_mobile}` : '📱 ID: AI-LEADER';
    if (levelEl) levelEl.textContent = `LEVEL ${vault.level || 1} 🔥`;
  }

  // -------------------------------------------------------------
  // 4. DIAGNOSIS CATALOG & CAREER LADDER
  // -------------------------------------------------------------
  async function loadDiagnosisCatalog() {
    const cacheBucket = Math.floor(Date.now() / 3600000);
    // 1. Diagnosis Catalog
    try {
      let res = await fetch('/data/netsurf-diagnosis-catalog.json?v=' + cacheBucket).catch(() => null);
      if (!res || !res.ok) res = await fetch('../data/netsurf-diagnosis-catalog.json?v=' + cacheBucket).catch(() => null);
      if (!res || !res.ok) res = await fetch('data/netsurf-diagnosis-catalog.json?v=' + cacheBucket).catch(() => null);
      if (res && res.ok) {
        catalogData = await res.json();
      }
    } catch (e) { }

    // 2. Marketing Hooks Seed
    try {
      let mktRes = await fetch('/data/netsurf-marketing-hooks.json?v=' + cacheBucket).catch(() => null);
      if (!mktRes || !mktRes.ok) mktRes = await fetch('../data/netsurf-marketing-hooks.json?v=' + cacheBucket).catch(() => null);
      if (!mktRes || !mktRes.ok) mktRes = await fetch('data/netsurf-marketing-hooks.json?v=' + cacheBucket).catch(() => null);
      if (mktRes && mktRes.ok) {
        const hooks = await mktRes.json();
        if (Array.isArray(hooks) && hooks.length) {
          mktCategories = hooks;
        }
      }
    } catch (e) { }

    // 3. Audio Training Scripts Seed
    try {
      let audRes = await fetch('/data/netsurf-audio-scripts.json?v=' + cacheBucket).catch(() => null);
      if (!audRes || !audRes.ok) audRes = await fetch('../data/netsurf-audio-scripts.json?v=' + cacheBucket).catch(() => null);
      if (!audRes || !audRes.ok) audRes = await fetch('data/netsurf-audio-scripts.json?v=' + cacheBucket).catch(() => null);
      if (audRes && audRes.ok) {
        const auds = await audRes.json();
        if (Array.isArray(auds) && auds.length) {
          publishedAudioLessons = auds;
        }
      }
    } catch (e) { }

    // Check for Admin Custom Catalog Overrides
    try {
      const customCatalog = JSON.parse(localStorage.getItem('AI_ADMIN_CATALOG_OVERRIDE') || 'null');
      if (customCatalog && customCatalog.categories && Array.isArray(customCatalog.categories)) {
        if (!catalogData) catalogData = { categories: [] };
        // Merge or replace categories
        customCatalog.categories.forEach(customCat => {
          const existIdx = catalogData.categories.findIndex(c => c.id === customCat.id);
          if (existIdx >= 0) {
            catalogData.categories[existIdx] = customCat;
          } else {
            catalogData.categories.push(customCat);
          }
        });
      }
    } catch (e) {
      console.warn("Error loading custom catalog override:", e);
    }

    // Check for Admin Marketing Category Overrides
    try {
      const adminMkt = JSON.parse(localStorage.getItem('AI_ADMIN_MARKETING_CATEGORIES') || 'null');
      if (Array.isArray(adminMkt) && adminMkt.length) {
        mktCategories = adminMkt;
      }
    } catch (e) { }

    // Check for Admin Audio Lesson Overrides
    try {
      const adminAud = JSON.parse(localStorage.getItem('AI_ADMIN_AUDIO_LESSONS') || 'null');
      if (Array.isArray(adminAud) && adminAud.length) {
        publishedAudioLessons = adminAud;
      }
    } catch (e) { }

    try {
      let cRes = await fetch('/data/netsurf-career-ladder.json?v=' + cacheBucket).catch(() => null);
      if (!cRes || !cRes.ok) cRes = await fetch('../data/netsurf-career-ladder.json?v=' + cacheBucket).catch(() => null);
      if (!cRes || !cRes.ok) cRes = await fetch('data/netsurf-career-ladder.json?v=' + cacheBucket).catch(() => null);
      if (cRes && cRes.ok) {
        careerLadderData = await cRes.json();
      }
    } catch (e) { }
  }

  // -------------------------------------------------------------
  // 5. TAB SWITCHING ENGINE (100% ROBUST & RELIABLE)
  // -------------------------------------------------------------
  function switchTab(tabId) {
    if (!tabId) return;

    // 1. Update Buttons
    const buttons = document.querySelectorAll('.g-tab-btn, .diary-nav-btn');
    buttons.forEach(b => {
      const bTab = b.getAttribute('data-tab');
      if (bTab === tabId) {
        b.classList.add('active');
      } else {
        b.classList.remove('active');
      }
    });

    // 2. Update Tab Panes
    const panes = document.querySelectorAll('.tab-pane');
    panes.forEach(p => {
      if (p.id === tabId) {
        p.classList.add('active');
        p.style.display = 'block';
      } else {
        p.classList.remove('active');
        p.style.display = 'none';
      }
    });

    // 3. Trigger Sub-Views
    if (tabId === 'tab-diary-ledger') {
      renderDiaryLedger();
      loadKbEntriesFromSupabase();
    } else if (tabId === 'tab-diary-followup') {
      renderDiaryFollowups();
      handleMainSubjectChange(document.getElementById('hubMainSubjectSelect')?.value || 'crop_doctor');
      updateHubQueueProgressUI();
    } else if (tabId === 'tab-diary-todo') {
      renderTodoPlanner();
    } else if (tabId === 'tab-diary-autoship') {
      renderAutoshipTracker();
      renderDirectTeamCards();
      renderGrowthProjection();
      renderCashflowSummary();
    } else if (tabId === 'tab-survey') {
      renderSurveyCategories();
    } else if (tabId === 'tab-khata') {
      renderKhataLedger();
    } else if (tabId === 'tab-autoship') {
      renderAutoshipTracker();
    } else if (tabId === 'tab-dsr') {
      renderDsrCounters();
      renderGrowthAnalyticsChart();
      renderTargetReverseCalculator();
    } else if (tabId === 'tab-success-path') {
      renderCareerLadderAndSuccessPath();
    } else if (tabId === 'tab-training') {
      renderTrainingHub();
    }
  }

  // -------------------------------------------------------------
  // 6. DUAL CLOSING COUNTDOWN ENGINE
  // -------------------------------------------------------------
  let _dualTimerStarted = false;
  function initDualTimers() {
    updateClosingTimers();
    if (!_dualTimerStarted) {
      _dualTimerStarted = true;
      setInterval(updateClosingTimers, 1000);
    }
  }

  function updateClosingTimers() {
    const now = new Date();

    // A. Weekly Friday Closing
    const nextFriday = new Date(now);
    const dayOfWeek = now.getDay();
    let daysUntilFriday = (5 - dayOfWeek + 7) % 7;
    if (daysUntilFriday === 0 && now.getHours() >= 23 && now.getMinutes() >= 59) {
      daysUntilFriday = 7;
    }
    nextFriday.setDate(now.getDate() + daysUntilFriday);
    nextFriday.setHours(23, 59, 59, 999);

    const diffFri = Math.max(0, nextFriday - now);
    const friDays = Math.floor(diffFri / (1000 * 60 * 60 * 24));
    const friHours = Math.floor((diffFri % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const friMins = Math.floor((diffFri % (1000 * 60 * 60)) / (1000 * 60));
    const friSecs = Math.floor((diffFri % (1000 * 60)) / 1000);

    const friTimerEl = document.getElementById('fridayCountdownDisplay');
    if (friTimerEl) {
      friTimerEl.textContent = `${friDays}d : ${String(friHours).padStart(2, '0')}h : ${String(friMins).padStart(2, '0')}m : ${String(friSecs).padStart(2, '0')}s`;
    }

    // B. 15-Day Mega Cycle Countdown (Synced with getActiveNetsurfCycleMeta, Admin Extension & Overdue Grace Period)
    let cycleEndDate;
    let activeMeta = null;
    try {
      if (typeof getActiveNetsurfCycleMeta === 'function') {
        activeMeta = getActiveNetsurfCycleMeta();
      }
    } catch (_) { }

    const effectiveEndStr = (activeMeta && activeMeta.endDate) || vault.custom_cycle_end_date || '';
    if (effectiveEndStr) {
      cycleEndDate = new Date(effectiveEndStr + 'T23:59:59');
    } else {
      const isFirstHalf = now.getDate() <= 15;
      cycleEndDate = new Date(now.getFullYear(), now.getMonth(), isFirstHalf ? 15 : new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), 23, 59, 59);
    }

    let isCycleClosedNow = false;
    try {
      const snap = (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getLatestSnapshot === 'function')
        ? window.AarogyamTeamNetwork.getLatestSnapshot()
        : null;
      isCycleClosedNow = Boolean(snap && snap.self_target && snap.self_target.is_closed);
    } catch (_) { }

    const rawDiffCycle = cycleEndDate - now;
    const isGraceOverdue = rawDiffCycle < 0 && !isCycleClosedNow;
    const diffCycle = isGraceOverdue ? Math.abs(rawDiffCycle) : Math.max(0, rawDiffCycle);
    const cycDays = Math.floor(diffCycle / (1000 * 60 * 60 * 24));
    const cycHours = Math.floor((diffCycle % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const cycMins = Math.floor((diffCycle % (1000 * 60 * 60)) / (1000 * 60));
    const cycSecs = Math.floor((diffCycle % (1000 * 60)) / 1000);

    const cycTimerEl = document.getElementById('megaCycleCountdownDisplay');
    if (cycTimerEl) {
      if (isGraceOverdue) {
        cycTimerEl.textContent = `-${cycDays}d : ${String(cycHours).padStart(2, '0')}h : ${String(cycMins).padStart(2, '0')}m : ${String(cycSecs).padStart(2, '0')}s (Grace Period)`;
        cycTimerEl.style.color = '#fbbf24';
      } else {
        cycTimerEl.textContent = `${cycDays}d : ${String(cycHours).padStart(2, '0')}h : ${String(cycMins).padStart(2, '0')}m : ${String(cycSecs).padStart(2, '0')}s`;
        cycTimerEl.style.color = '';
      }
    }

    // C. User AC Radar Netsurf-Style Live Cycle Timer Widget
    const timerMount = document.getElementById('acUserNetsurfCycleTimerMount');
    if (timerMount) {
      if (!document.getElementById('nsCycleDaysVal')) {
        const endParts = effectiveEndStr ? effectiveEndStr.split('-') : [];
        const cycleEndDDMMYY = endParts.length === 3 ? `${endParts[2]}.${endParts[1]}.${endParts[0].slice(-2)}` : '--.--.--';
        const cycleLabelTxt = (activeMeta && activeMeta.label) ? activeMeta.label : '15-दिन साइकिल';
        timerMount.innerHTML = `
          <div id="nsCycleBannerBox" style="background:#f1f5f9; border:1.5px solid #cbd5e1; border-radius:10px; padding:7px 9px; color:#0f172a; display:flex; justify-content:space-between; align-items:center; flex-wrap:nowrap; gap:6px;">
            <div style="flex:1; min-width:0; line-height:1.3;">
              <div id="nsCycleNowDate" style="font-size:0.74rem; font-weight:800; color:#475569; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Date : --</div>
              <div id="nsCycleNowTime" style="font-size:0.84rem; font-weight:900; color:#0f172a; white-space:nowrap;">Time : --:--:--</div>
              <div style="display:flex; align-items:center; gap:5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                <span id="nsCycleEndsTxt" style="font-size:0.78rem; font-weight:900; color:#0f172a;">CYCLE ENDS: ${cycleEndDDMMYY}</span>
                <span id="nsCycleLabelTxt" style="display:none;">${cycleLabelTxt}</span>
              </div>
            </div>
            <div style="display:grid; grid-template-columns:repeat(4, minmax(33px, 1fr)); gap:4px; text-align:center; flex-shrink:0;">
              <div>
                <div style="font-size:0.56rem; font-weight:900; color:#334155; margin-bottom:2px;">DAYS</div>
                <div id="nsCycleDaysVal" style="background:#3f444d; color:#ffffff; font-weight:900; font-size:0.88rem; padding:4px 5px; border-radius:6px; min-width:32px;">${isGraceOverdue ? ('-' + cycDays) : cycDays}</div>
              </div>
              <div>
                <div style="font-size:0.56rem; font-weight:900; color:#334155; margin-bottom:2px;">HOURS</div>
                <div id="nsCycleHoursVal" style="background:#3f444d; color:#ffffff; font-weight:900; font-size:0.88rem; padding:4px 5px; border-radius:6px; min-width:32px;">${String(cycHours).padStart(2, '0')}</div>
              </div>
              <div>
                <div style="font-size:0.56rem; font-weight:900; color:#334155; margin-bottom:2px;">MIN.</div>
                <div id="nsCycleMinsVal" style="background:#3f444d; color:#ffffff; font-weight:900; font-size:0.88rem; padding:4px 5px; border-radius:6px; min-width:32px;">${String(cycMins).padStart(2, '0')}</div>
              </div>
              <div>
                <div style="font-size:0.56rem; font-weight:900; color:#334155; margin-bottom:2px;">SEC.</div>
                <div id="nsCycleSecsVal" style="background:#3f444d; color:#ffffff; font-weight:900; font-size:0.88rem; padding:4px 5px; border-radius:6px; min-width:32px;">${String(cycSecs).padStart(2, '0')}</div>
              </div>
            </div>
          </div>
        `;
      }
      const dateFmt = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
      const timeFmt = now.toLocaleTimeString('en-GB', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const endParts = effectiveEndStr ? effectiveEndStr.split('-') : [];
      const cycleEndDDMMYY = endParts.length === 3 ? `${endParts[2]}.${endParts[1]}.${endParts[0].slice(-2)}` : '--.--.--';
      const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      setT('nsCycleNowDate', `Date : ${dateFmt}`);
      setT('nsCycleNowTime', `Time : ${timeFmt}`);
      setT('nsCycleEndsTxt', isGraceOverdue ? `CYCLE ENDED: ${cycleEndDDMMYY} (GRACE PERIOD)` : `CYCLE ENDS: ${cycleEndDDMMYY}`);
      const lblEl = document.getElementById('nsCycleLabelTxt');
      if (lblEl) {
        if (isGraceOverdue) {
          lblEl.textContent = `⏳ ग्रेस पीरियड चालू (क्लोज़िंग शेष • -${cycDays} दिन)`;
          lblEl.style.color = '#b91c1c';
        } else {
          if (activeMeta && activeMeta.label) lblEl.textContent = activeMeta.label;
          lblEl.style.color = '#1d4ed8';
        }
      }
      const bannerBox = document.getElementById('nsCycleBannerBox');
      if (bannerBox) {
        bannerBox.style.background = isGraceOverdue ? '#fef2f2' : '#f1f5f9';
        bannerBox.style.borderColor = isGraceOverdue ? '#fca5a5' : '#cbd5e1';
      }
      const boxBg = isGraceOverdue ? '#b91c1c' : '#3f444d';
      ['nsCycleDaysVal', 'nsCycleHoursVal', 'nsCycleMinsVal', 'nsCycleSecsVal'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.background = boxBg;
      });
      setT('nsCycleDaysVal', isGraceOverdue ? `-${cycDays}` : String(cycDays));
      setT('nsCycleHoursVal', String(cycHours).padStart(2, '0'));
      setT('nsCycleMinsVal', String(cycMins).padStart(2, '0'));
      setT('nsCycleSecsVal', String(cycSecs).padStart(2, '0'));
    }
  }

  // -------------------------------------------------------------
  // 7. RENDER ALL VIEWS
  // -------------------------------------------------------------
  function renderAllViews() {
    renderClosingStats();
    renderSurveyCategories();
    renderMarketingModule();
    renderKhataLedger();
    renderAutoshipTracker();
    renderDsrCounters();
    renderTodoList();
    renderCareerLadderAndSuccessPath();
    renderTrainingHub();
  }

  function renderClosingStats() {
    const friTotal = vault.friday_retail_total || 0;
    const fortTotal = vault.fortnight_turnover || 0;

    const friTotalEl = document.getElementById('fridayRetailTotalVal');
    const fortTotalEl = document.getElementById('fortnightTurnoverVal');
    if (friTotalEl) friTotalEl.textContent = `₹${friTotal.toLocaleString('en-IN')}`;
    if (fortTotalEl) fortTotalEl.textContent = `₹${fortTotal.toLocaleString('en-IN')}`;

    const friBarEl = document.getElementById('fridayProgressBar');
    if (friBarEl) {
      const progressPercent = Math.min(100, Math.round((friTotal / 8000) * 100));
      friBarEl.style.width = `${Math.max(5, progressPercent)}%`;
    }

    const fortBarEl = document.getElementById('megaCycleProgressBar');
    if (fortBarEl) {
      const capPercent = Math.min(100, (fortTotal / 819250) * 100);
      fortBarEl.style.width = `${Math.max(3, capPercent)}%`;
    }
  }

  // -------------------------------------------------------------
  // 8. TAB 1: SURVEY & SOLUTION DIAGNOSIS
  // -------------------------------------------------------------
  function renderSurveyCategories() {
    const wrap = document.getElementById('surveyCategoryList');
    if (!wrap || !catalogData || !catalogData.categories) return;

    wrap.innerHTML = catalogData.categories.map(c => `
      <button 
        type="button" 
        class="cat-pick-btn ${c.id === activeCategory ? 'selected' : ''}" 
        data-cat="${c.id}"
        onclick="window.AarogyamETailer.selectCategory('${c.id}')"
      >
        <div style="font-size:1.6rem;margin-bottom:4px;">${c.icon || '🌱'}</div>
        <div style="font-weight:800;">${c.badge || c.name}</div>
      </button>
    `).join('');

    renderCategoryProblems();
  }

  function renderCategoryProblems(searchQuery) {
    const listWrap = document.getElementById('surveyProblemList');
    if (!listWrap || !catalogData) return;

    let problemsToRender = [];
    if (searchQuery && searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      (catalogData.categories || []).forEach(cat => {
        (cat.problems || []).forEach(p => {
          if (
            (p.title && p.title.toLowerCase().includes(q)) ||
            (p.symptoms && p.symptoms.toLowerCase().includes(q)) ||
            ((p.products || []).join(' ').toLowerCase().includes(q))
          ) {
            problemsToRender.push(p);
          }
        });
      });
    } else {
      const currentCat = (catalogData.categories || []).find(c => c.id === activeCategory);
      if (currentCat && currentCat.problems) {
        problemsToRender = currentCat.problems;
      }
    }

    if (!problemsToRender || problemsToRender.length === 0) {
      listWrap.innerHTML = '<div style="color:var(--text-muted);padding:14px;text-align:center;background:var(--bg-card-inner);border-radius:10px;">🔍 कोई समस्या या लक्षण नहीं मिला। कृपया पुनः खोजें।</div>';
      return;
    }

    listWrap.innerHTML = problemsToRender.map(p => `
      <div 
        class="prob-pick-item ${selectedProblem && selectedProblem.id === p.id ? 'selected' : ''}"
        onclick="window.AarogyamETailer.selectProblem('${p.id}')"
      >
        <div>
          <h4 style="font-size:0.92rem;font-weight:800;margin:0;">${p.title}</h4>
          <p style="font-size:0.75rem;color:var(--text-muted);margin-top:3px;">${p.symptoms || (p.products ? p.products.join(' + ') : '')}</p>
        </div>
        <span style="font-size:1.2rem;color:#38bdf8;flex-shrink:0;">👉</span>
      </div>
    `).join('');

    renderDiagnosisResult();
  }

  function renderDiagnosisResult() {
    const resBox = document.getElementById('surveyDiagnosisResultBox');
    if (!resBox) return;

    if (!selectedProblem) {
      resBox.style.display = 'none';
      return;
    }

    resBox.style.display = 'block';
    resBox.innerHTML = `
      <div style="background:var(--bg-card-inner);border:1.5px solid #10b981;border-radius:12px;padding:14px;margin-top:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="background:rgba(16,185,129,0.2);color:#34d399;font-size:0.72rem;font-weight:800;padding:2px 8px;border-radius:4px;">सटीक कॉम्बो समाधान</span>
          <span style="color:#fbbf24;font-size:0.75rem;font-weight:800;">100% जैविक परिणाम</span>
        </div>
        <h4 style="font-size:1rem;color:var(--text-title);margin:6px 0;">${selectedProblem.title}</h4>
        
        <div style="font-size:0.82rem;color:#e2e8f0;margin:6px 0;">
          <strong>🧪 दिए जाने वाले प्रोडक्ट्स:</strong> ${(selectedProblem.products || []).join(' + ')}
        </div>
        <div style="font-size:0.8rem;color:#cbd5e1;">
          <strong>💧 उपयोग विधि:</strong> ${selectedProblem.dosage || ''}
        </div>
        <div style="font-size:0.8rem;color:#34d399;margin-top:4px;">
          <strong>✨ लाभ:</strong> ${selectedProblem.benefits || ''}
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:12px;">
          <button type="button" class="btn-royal-blue btn-royal-blue-sm" style="padding:6px 6px;font-size:0.75rem;justify-content:center;" onclick="window.AarogyamETailer.openAddToKhataModal('${selectedProblem.id}')">
            <span>📖 खाता</span>
          </button>
          <button type="button" class="btn-action-green" style="padding:6px 6px;font-size:0.75rem;justify-content:center;" onclick="window.AarogyamETailer.sendSolutionWhatsApp('${selectedProblem.id}')">
            <span>📲 WhatsApp</span>
          </button>
          <button type="button" class="btn-royal-blue btn-royal-blue-sm" style="padding:6px 6px;font-size:0.75rem;background:#3b82f6;justify-content:center;" onclick="window.AarogyamETailer.sendSolutionNative('${selectedProblem.id}')">
            <span>🌐 अन्य शेयर</span>
          </button>
        </div>
      </div>
    `;
  }

  // -------------------------------------------------------------
  // 8.5 INTEGRATED MARKETING ENGINE (UCAS MERGED WITH ZERO EGRESS)
  // -------------------------------------------------------------
  const CORE_LANDING_PAGES = [
    {
      id: 'kharif_guide',
      title: '🌾 खरीफ मास्टर गाइड 2026',
      category: 'agriculture',
      path: '/ebooks/kharif-master-guide-2026.html',
      badge: 'Bestseller 🔥',
      defaultHook: 'फसल की पैदावार 30% तक बढ़ाएं और कीटनाशक का खर्च आधा करें!',
      defaultMsg: 'नमस्ते {name} जी,\n\nक्या आप इस सीजन में अपनी फसल (सोयाबीन/कपास/मक्का/धान) से बंपर उत्पादन लेना चाहते हैं?\n\nआरोग्यम इंडिया की प्रामाणिक "खरीफ मास्टर गाइड 2026" अब उपलब्ध है।\n\n👉 अभी गाइड पढ़ें:\n{link}\n\nसम्पर्क: {my_name}'
    },
    {
      id: 'kheti_dr',
      title: '👨‍⚕️ खेती डॉक्टर — सम्पूर्ण फसल सुरक्षा',
      category: 'agriculture',
      path: '/ebooks/kheti-dr.html',
      badge: 'Biofit Special 🌾',
      defaultHook: 'फसल में लगने वाले हर कीट, इल्ली व रोग का 100% जैविक समाधान!',
      defaultMsg: 'नमस्ते {name} जी,\n\nफसलों में कीट, इल्ली, रस चूसक कीट व पीलापन की समस्या से परेशान हैं? "खेती डॉक्टर" से पाएं जैविक और वैज्ञानिक समाधान।\n\n👉 यहाँ देखें सम्पूर्ण जानकारी:\n{link}\n\nशुभकामनाएं,\n{my_name}'
    },
    {
      id: 'cfc_dairy',
      title: '🐄 CFC Plus — डेयरी पशुधन क्रांति',
      category: 'cattle',
      path: '/pages/smart-etailer.html',
      badge: 'Dairy Booster 🥛',
      defaultHook: 'पशुओं का दूध 15-20% बढ़ाएं और फैट में 1.0 डिग्री तक का सुधार पाएं!',
      defaultMsg: 'नमस्ते {name} जी,\n\nक्या आप गाय/भैंस के कम दूध और कम फैट से परेशान हैं? नेटसर्फ CFC Plus से 7 दिनों में दूध व फैट बढ़ाएं।\n\n👉 पूरी रिपोर्ट और खुराक यहाँ देखें:\n{link}\n\nसम्पर्क: {my_name}'
    },
    {
      id: 'health_naturamore',
      title: '💊 नेचुरामोर — सम्पूर्ण स्वास्थ्य व पोषण',
      category: 'health',
      path: '/ebooks/health.html',
      badge: 'Wellness ❤️',
      defaultHook: 'डायबिटीज, बीपी और जोड़ों के दर्द का सुरक्षित व प्राकृतिक समाधान!',
      defaultMsg: 'नमस्ते {name} जी,\n\nस्वस्थ और रोगमुक्त जीवन के लिए नेचुरामोर पोषण और आयुर्वेदिक डाइट चार्ट देखें।\n\n👉 अपनी हेल्थ गाइड अभी पढ़ें:\n{link}\n\nसादर,\n{my_name}'
    },
    {
      id: 'netsurf_opportunity',
      title: '🏢 नेटसर्फ बिज़नेस & ₹8,19,250 प्लान',
      category: 'business',
      path: '/pages/smart-etailer.html',
      badge: 'Income Plan 💎',
      defaultHook: 'हर शुक्रवार 15% रिटेल बोनस व 15 दिन में ₹8,19,250 तक कमाने का अवसर!',
      defaultMsg: 'नमस्ते {name} जी,\n\nस्मार्टफोन से पार्ट-टाइम काम करके हर हफ्ते शुक्रवार को 15% रिटेल बोनस कमाएं। 25 साल पुरानी डायरेक्ट सेलिंग कंपनी के साथ जुड़ें।\n\n👉 पूरी बिज़नेस योजना यहाँ देखें:\n{link}\n\nलीडर: {my_name}'
    }
  ];

  let selectedMktLpId = 'kharif_guide';
  let mktCategories = [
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
  ];

  function getDynamicReferralUrl(path) {
    const shareId = vault.share_id || (window.getUserShareId ? window.getUserShareId() : 'AI-LEADER');
    const origin = window.location.origin || '';
    const base = path.startsWith('http') ? path : (origin + path);
    try {
      const u = new URL(base, origin || 'http://localhost');
      u.searchParams.set('share_id', shareId);
      u.searchParams.delete('ref');
      if (vault.user_mobile) u.searchParams.set('phone', vault.user_mobile);
      return u.toString();
    } catch (e) {
      return base + `?share_id=${encodeURIComponent(shareId)}`;
    }
  }

  function renderMarketingModule() {
    renderMktLandingPages();
    populateMktHookCategoryDropdown();
    updateMktMessagePreview();
    renderMktRecipients('all');
  }

  function renderMktLandingPages() {
    const grid = document.getElementById('mktLandingPagesGrid');
    if (!grid) return;

    let pages = [...CORE_LANDING_PAGES];
    try {
      const customLps = JSON.parse(localStorage.getItem('AI_ADMIN_MARKETING_PAGES') || '[]');
      if (Array.isArray(customLps) && customLps.length) {
        pages = [...customLps, ...pages];
      }
    } catch (e) { }

    grid.innerHTML = pages.map(lp => {
      const isSelected = (lp.id === selectedMktLpId);
      return `
        <div class="mkt-landing-card ${isSelected ? 'active' : ''}" onclick="window.AarogyamETailer.selectMktLandingPage('${lp.id}')">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <span style="font-size:0.7rem;background:var(--bg-page);color:#38bdf8;padding:2px 8px;border-radius:6px;font-weight:800;">${lp.badge || 'PRO'}</span>
            ${isSelected ? '<span style="font-size:0.75rem;color:#10b981;font-weight:900;">✅ एक्टिव</span>' : ''}
          </div>
          <strong style="font-size:0.88rem;color:var(--text-title);display:block;margin:2px 0;">${lp.title}</strong>
          <span style="font-size:0.72rem;color:var(--text-muted);display:block;">${lp.defaultHook || ''}</span>
        </div>
      `;
    }).join('');

    const activeBadge = document.getElementById('mktActiveLpBadge');
    const currLp = pages.find(p => p.id === selectedMktLpId) || pages[0];
    if (activeBadge && currLp) {
      activeBadge.textContent = currLp.title;
    }
  }

  function populateMktHookCategoryDropdown() {
    const catSelect = document.getElementById('mktHookCategorySelect');
    if (!catSelect) return;

    try {
      const adminCats = JSON.parse(localStorage.getItem('AI_ADMIN_MARKETING_CATEGORIES') || '[]');
      if (Array.isArray(adminCats) && adminCats.length) {
        mktCategories = adminCats;
      }
    } catch (e) { }

    catSelect.innerHTML = mktCategories.map(c => `
      <option value="${c.id}">${c.name}</option>
    `).join('');

    if (mktCategories.length > 0) {
      populateMktHookTemplatesDropdown(mktCategories[0].id);
    }
  }

  function populateMktHookTemplatesDropdown(catId) {
    const tmplSelect = document.getElementById('mktHookTemplateSelect');
    if (!tmplSelect) return;

    const cat = mktCategories.find(c => c.id === catId);
    if (!cat || !cat.templates) {
      tmplSelect.innerHTML = '<option value="">कोई टेम्पलेट नहीं</option>';
      return;
    }

    tmplSelect.innerHTML = cat.templates.map(t => `
      <option value="${t.id}">${t.title}</option>
    `).join('');
  }

  function updateMktMessagePreview() {
    const msgBox = document.getElementById('mktMessageBox');
    const linkDisplay = document.getElementById('mktReferralLinkDisplay');
    if (!msgBox) return;

    const pages = [...CORE_LANDING_PAGES];
    const currLp = pages.find(p => p.id === selectedMktLpId) || pages[0];
    const targetUrl = getDynamicReferralUrl(currLp.path);

    if (linkDisplay) {
      linkDisplay.value = targetUrl;
    }

    const catSelect = document.getElementById('mktHookCategorySelect');
    const tmplSelect = document.getElementById('mktHookTemplateSelect');
    const activeCatId = catSelect ? catSelect.value : (mktCategories[0] && mktCategories[0].id);
    const cat = mktCategories.find(c => c.id === activeCatId);
    const activeTmplId = tmplSelect ? tmplSelect.value : (cat && cat.templates && cat.templates[0] && cat.templates[0].id);
    const tmpl = (cat && cat.templates && cat.templates.find(t => t.id === activeTmplId)) || (cat && cat.templates && cat.templates[0]);

    let fullMsg = '';
    const myName = vault.distributor_name || 'स्मार्ट ई-टेलर लीडर';

    if (tmpl) {
      fullMsg = `${tmpl.hook || ''}\n\n${tmpl.shayari || ''}\n\n${tmpl.cta || '👉 यहाँ देखें संपूर्ण विवरण:'}\n${targetUrl}\n\nसादर,\n${myName} (📱 ${vault.user_mobile || ''})`;
    } else {
      fullMsg = (currLp.defaultMsg || '')
        .replace('{name}', 'किसान मित्र')
        .replace('{link}', targetUrl)
        .replace('{my_name}', myName);
    }

    msgBox.value = fullMsg;
  }

  function renderMktRecipients(filterCat) {
    const listWrap = document.getElementById('mktRecipientsList');
    if (!listWrap) return;

    const khataRecs = vault.khata_records || [];
    let contacts = [];

    // Fallback default sample contacts if ledger is empty
    if (khataRecs.length === 0) {
      contacts = [
        { name: 'रामलाल पाटीदार', phone: '9826011223', category: 'agriculture', note: 'कपास व सोयाबीन' },
        { name: 'दिनेश जाट', phone: '9826033445', category: 'cattle', note: '4 गाय, 2 भैंस' },
        { name: 'सुरेश पटेल', phone: '9826055667', category: 'health', note: 'जोड़ों का दर्द' },
        { name: 'मुकेश शर्मा', phone: '9826077889', category: 'netsurf', note: 'बिज़नेस प्रोस्पेक्ट' }
      ];
    } else {
      contacts = khataRecs.map(r => ({
        name: r.customer_name,
        phone: r.mobile,
        category: (r.products_detail || '').toLowerCase().includes('cfc') ? 'cattle' : 'agriculture',
        note: r.products_detail || 'नियमित ग्राहक'
      }));
    }

    if (filterCat && filterCat !== 'all') {
      contacts = contacts.filter(c => c.category === filterCat);
    }

    if (contacts.length === 0) {
      listWrap.innerHTML = `
        <div style="text-align:center;padding:14px;color:var(--text-muted);font-size:0.8rem;">
          कोई कांटेक्ट उपलब्ध नहीं। खाता बुक में एंट्री जोड़ें!
        </div>
      `;
      return;
    }

    listWrap.innerHTML = contacts.map(c => `
      <div class="mkt-recipient-item">
        <div>
          <strong style="color:var(--text-title);font-size:0.86rem;">${c.name}</strong>
          <span style="font-size:0.72rem;color:var(--text-muted);margin-left:6px;">📱 ${c.phone || ''}</span>
          <div style="font-size:0.7rem;color:#38bdf8;">📌 ${c.note}</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn-royal-blue btn-royal-blue-sm" style="padding:4px 8px;font-size:0.72rem;background:#16a34a !important;border:none;" onclick="window.AarogyamETailer.sendMktToIndividual('${c.phone}', \`${(c.name).replace(/`/g, '')}\`)">
            <i class="fa-brands fa-whatsapp"></i> <span>भेजें</span>
          </button>
          ${c.phone ? `
            <a href="tel:${c.phone}" class="btn-royal-blue btn-royal-blue-sm" style="padding:4px 8px;font-size:0.72rem;background:var(--bg-card);border:1px solid var(--border-card);text-decoration:none;color:var(--text-main);">
              <i class="fa-solid fa-phone"></i>
            </a>
          ` : ''}
        </div>
      </div>
    `).join('');
  }

  // -------------------------------------------------------------
  // 9. TAB 2: KHATA BOOK & CASH/UDHAR LEDGER
  // -------------------------------------------------------------
  function renderKhataLedger() {
    const listWrap = document.getElementById('khataRecordsList');
    const totalSalesEl = document.getElementById('khataTotalSalesVal');
    const totalCashEl = document.getElementById('khataTotalCashVal');
    const totalUdharEl = document.getElementById('khataTotalUdharVal');

    const records = vault.khata_records || [];
    let totSales = 0, totCash = 0, totUdhar = 0;

    records.forEach(r => {
      totSales += (Number(r.bill_amount) || 0);
      totCash += (Number(r.cash_paid) || 0);
      totUdhar += (Number(r.udhar_balance) || 0);
    });

    if (totalSalesEl) totalSalesEl.textContent = `₹${totSales.toLocaleString('en-IN')}`;
    if (totalCashEl) totalCashEl.textContent = `₹${totCash.toLocaleString('en-IN')}`;
    if (totalUdharEl) totalUdharEl.textContent = `₹${totUdhar.toLocaleString('en-IN')}`;

    if (!listWrap) return;

    if (records.length === 0) {
      listWrap.innerHTML = `
        <div style="text-align:center;padding:24px 12px;color:var(--text-muted);background:var(--bg-card);border:1px dashed var(--border-subtle);border-radius:12px;">
          <p style="font-size:0.9rem;margin-bottom:8px;">📖 अभी तक कोई खाता एंट्री दर्ज नहीं है।</p>
          <button type="button" class="btn-royal-blue btn-royal-blue-sm" onclick="window.AarogyamETailer.openManualKhataModal()">
            <span>➕ पहली सेल एंट्री दर्ज करें</span>
          </button>
        </div>
      `;
      return;
    }

    listWrap.innerHTML = records.map((r, idx) => `
      <div style="background:var(--bg-card);border:1px solid var(--border-card);border-radius:10px;padding:12px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div>
          <strong style="color:var(--text-title);font-size:0.92rem;">${r.customer_name}</strong>
          <span style="font-size:0.75rem;color:var(--text-muted);margin-left:6px;">📱 ${r.mobile || 'No Phone'}</span>
          <div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px;">📦 ${r.products_detail || 'Netsurf Products'}</div>
        </div>
        <div style="display:flex;align-items:center;gap:12px;">
          <div style="text-align:right;">
            <div style="font-size:0.95rem;font-weight:800;color:var(--text-title);">₹${Number(r.bill_amount).toLocaleString('en-IN')}</div>
            <div style="font-size:0.72rem;color:${r.udhar_balance > 0 ? '#ef4444' : '#10b981'};font-weight:700;">
              ${r.udhar_balance > 0 ? `उधार: ₹${Number(r.udhar_balance).toLocaleString('en-IN')}` : '✅ पूर्ण भुगतान'}
            </div>
          </div>
          <button type="button" style="background:#ef444422;border:1px solid #ef4444;color:#ef4444;padding:4px 8px;border-radius:6px;cursor:pointer;font-size:0.75rem;" onclick="window.AarogyamETailer.deleteKhataEntry(${idx})">
            🗑️
          </button>
        </div>
      </div>
    `).join('');
  }

  // -------------------------------------------------------------
  // 10. TAB 3: AUTOSHIP 6TH MONTH RADAR
  // -------------------------------------------------------------

  // Render Direct Team Members (मेरी डायरेक्ट टीम साथी) on My Team Dairy Page
  // Direct Team Cards Renderer
  function renderDirectTeamCards() {
    const teamWrap = document.getElementById('directTeamCardsList');
    const diaryWrap = document.getElementById('diaryEntriesCardsList');

    const myMob = getUserMobile();
    const myShareId = getAppUserShareId();
    const myProfileId = getAppUserProfileId();

    if (!myMob) {
      localStorage.removeItem('AI_DIRECT_REFERRALS_CACHE');
      renderTeamCardsHtml([]);
      return;
    }

    // Strict Lock for Inactive User: direct team locked
    if (!isUserAccountActive()) {
      if (teamWrap) {
        teamWrap.innerHTML = `
          <div style="background:#ffffff; border:2px solid #000000; border-radius:12px; padding:24px 16px; text-align:center; box-shadow:0 4px 12px rgba(0,0,0,0.08); margin:10px 0;">
            <div style="font-size:2.8rem; margin-bottom:8px;">🔒</div>
            <h4 style="margin:0 0 8px 0; color:#000000 !important; font-size:1.15rem; font-weight:900;">डायरेक्ट टीम लॉक है</h4>
            <p style="margin:0 0 16px 0; color:#000000 !important; font-size:0.86rem; font-weight:800; line-height:1.5;">
              यह सुविधा सक्रिय आरोग्यम पार्टनर्स के लिए है। अपना पहला ऑर्डर पूरा करें या सब्सक्रिप्शन सक्रिय कराएं, स्टेटस एक्टिव होते ही ताला स्वतः खुल जाएगा!
            </p>
            <a href="/pages/health.html" style="display:inline-block; background:#0052cc; color:#ffffff !important; font-weight:900; font-size:0.92rem; padding:10px 22px; border-radius:8px; text-decoration:none; border:2px solid #000000; box-shadow:0 3px 8px rgba(0,82,204,0.35);">
              🚀 अभी ऑर्डर करें व सक्रिय करें
            </a>
          </div>
        `;
      }
      return;
    }

    // 0. Instant Cache-First Render (0.01s instant UI without network delay)
    renderCachedOrEmptyTeam();

    const teamSyncKey = 'AI_TEAM_PROFILES_SYNC_TS_' + (myMob || myShareId || 'anon');
    try {
      const lastTeamSync = Number(sessionStorage.getItem(teamSyncKey) || 0);
      if (lastTeamSync && (Date.now() - lastTeamSync < 300000) && localStorage.getItem('AI_DIRECT_REFERRALS_CACHE') !== null) {
        return;
      }
    } catch (_) { }

    // 1. Fetch from Supabase profiles (UUID-safe and REST fallback enabled)
    try {
      const isUuid = (str) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(str || ''));
      const filters = [];
      if (/^[0-9]{10}$/.test(myMob)) filters.push(`referral_mobile.eq.${myMob}`);
      if (myShareId) {
        filters.push(`referral_code.eq.${myShareId}`);
      }
      if (myProfileId && isUuid(myProfileId)) filters.push(`referred_by.eq.${myProfileId}`);

      const filterStr = filters.join(',');
      if (filterStr) {
        const fetchDirectTeamRest = () => {
          if (typeof fetch === 'function') {
            const qUrl = `https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/profiles?or=(${encodeURIComponent(filterStr)})&select=id,full_name,mobile,district,address,share_id,referral_mobile,referral_code,referred_by,is_active,role,membership_level,created_at&order=created_at.desc&limit=1000`;
            fetch(qUrl, { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY } })
              .then(r => r.json())
              .then(d => {
                if (Array.isArray(d)) {
                  try { sessionStorage.setItem(teamSyncKey, String(Date.now())); } catch (_) { }
                }
                if (Array.isArray(d) && d.length > 0) {
                  localStorage.setItem('AI_DIRECT_REFERRALS_CACHE', JSON.stringify(d));
                  renderTeamCardsHtml(d);
                  if (typeof renderEntryPageContactList === 'function') renderEntryPageContactList(1);
                } else {
                  renderCachedOrEmptyTeam();
                }
              }).catch(() => { renderCachedOrEmptyTeam(); });
          } else {
            renderCachedOrEmptyTeam();
          }
        };

        if (window.supabase && typeof window.supabase.createClient === 'function') {
          const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
          client.from('profiles').select('id, full_name, mobile, district, address, share_id, referral_mobile, referral_code, referred_by, is_active, role, membership_level, created_at').or(filterStr).order('created_at', { ascending: false }).limit(1000).then(({ data, error }) => {
            if (!error && data && data.length > 0) {
              try { sessionStorage.setItem(teamSyncKey, String(Date.now())); } catch (_) { }
              localStorage.setItem('AI_DIRECT_REFERRALS_CACHE', JSON.stringify(data));
              renderTeamCardsHtml(data);
              if (typeof renderEntryPageContactList === 'function') renderEntryPageContactList(1);
            } else {
              fetchDirectTeamRest();
            }
          }).catch(() => {
            fetchDirectTeamRest();
          });
        } else {
          fetchDirectTeamRest();
        }
      } else {
        renderCachedOrEmptyTeam();
      }
    } catch (_) {
      renderCachedOrEmptyTeam();
    }

    // 2. Render Local Diary Leads into #diaryEntriesCardsList
    if (diaryWrap) {
      const localEntries = getLocalDiaryEntries();
      if (!localEntries || localEntries.length === 0) {
        diaryWrap.innerHTML = `
          <div style="text-align:center; padding:18px; color:#64748b; font-size:0.84rem; background:#f8fafc; border-radius:8px; border:1px dashed #cbd5e1;">
            📭 वर्तमान में कोई लोकल डायरी प्रविष्टि दर्ज नहीं है। ऊपर '➕ नई एंट्री' से नया संपर्क जोड़ें!
          </div>
        `;
      } else {
        diaryWrap.innerHTML = localEntries.slice(0, 50).map(e => `
          <div style="background:#ffffff; border:1.5px solid #cbd5e1; border-radius:10px; padding:10px 12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <div>
              <strong style="color:#0f172a; font-size:0.96rem; display:block;">${e.name}</strong>
              <span style="font-size:0.76rem; color:#64748b; font-weight:600;">📱 ${e.mobile} • 📍 ${e.place || 'स्थानीय'} • 🌾 ${e.need || 'सामान्य'}</span>
            </div>
            <div style="display:flex; gap:6px;">
              <button type="button" onclick="window.AarogyamETailer.directFillToKhataForm('${e.mobile}')" style="background:#fef2f2; color:#dc2626; border:1px solid #fecaca; padding:5px 10px; border-radius:6px; font-size:0.75rem; font-weight:800; cursor:pointer;">
                📕 खाता
              </button>
              <button type="button" onclick="window.open('https://api.whatsapp.com/send?phone=91${e.mobile}', '_blank')" style="background:#f0fdf4; color:#16a34a; border:1px solid #bbf7d0; padding:5px 10px; border-radius:6px; font-size:0.75rem; font-weight:800; cursor:pointer;">
                💬 WhatsApp
              </button>
            </div>
          </div>
        `).join('');
      }
    }
  }

  function renderCachedOrEmptyTeam() {
    let cached = [];
    try { cached = JSON.parse(localStorage.getItem('AI_DIRECT_REFERRALS_CACHE') || '[]'); } catch (_) { }
    if (!cached.length) {
      try { cached = JSON.parse(localStorage.getItem('AOI_DIRECT_REFERRALS_LEDGER') || '[]'); } catch (_) { }
    }
    renderTeamCardsHtml(cached);
  }

  function renderTeamCardsHtml(teamList) {
    const teamWrap = document.getElementById('directTeamCardsList');
    if (!teamWrap) return;

    if (!teamList || teamList.length === 0) {
      const myShareId = getAppUserShareId();
      teamWrap.innerHTML = `
        <div style="text-align:center; padding:24px 14px; background:#f8fafc; border:1.5px dashed #bfdbfe; border-radius:10px; color:#475569;">
          <div style="font-size:2rem; margin-bottom:6px;">🤝</div>
          <strong style="color:#0f172a; font-size:0.98rem; display:block; margin-bottom:4px;">अभी कोई डायरेक्ट टीम साथी पंजीकृत नहीं है</strong>
          <span style="font-size:0.78rem; color:#64748b; display:block; margin-bottom:12px;">
            अपनी रेफरल शेयर आईडी (<strong>${myShareId}</strong>) अपने मित्रों व फील्ड साथियों के साथ शेयर करें। जुड़ते ही वे यहाँ लाइव दिखेंगे!
          </span>
          <button type="button" onclick="if(window.shareMyTeamPage){window.shareMyTeamPage();}else{window.AarogyamETailer.openUniversalShareModalFromHub();}" style="background:#0052cc; color:#ffffff; border:none; padding:8px 18px; border-radius:20px; font-weight:800; font-size:0.82rem; cursor:pointer; box-shadow:0 3px 10px rgba(0,82,204,0.3);">
            🔗 अपनी रेफरल लिंक शेयर करें
          </button>
        </div>
      `;
      return;
    }

    teamWrap.innerHTML = teamList.map(member => {
      const name = member.full_name || member.name || 'टीम साथी';
      const mob = member.mobile || member.phone || '';
      const place = member.district || member.place || member.city || member.address || '';
      const shareId = member.share_id || '';
      const netsurfId = member.netsurf_id || '';
      const isMemberActive = Boolean(member.is_active === true || member.is_active === 'true' || member.role === 'admin' || member.membership_level === 'vip');

      return `
        <div style="background:#ffffff; border:2px solid #000000; border-radius:10px; padding:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:8px; box-shadow:0 2px 6px rgba(0,0,0,0.06);">
          <div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong style="font-size:1.02rem; color:#0f172a; font-weight:900;">${name}</strong>
              ${isMemberActive ? '<span style="background:#f0fdf4 !important; color:#16a34a !important; font-size:0.72rem !important; font-weight:900 !important; padding:2px 8px; border-radius:6px; border:1.5px solid #16a34a !important;">🟢 एक्टिव साथी</span>' : '<span style="background:#f1f5f9 !important; color:#475569 !important; font-size:0.72rem !important; font-weight:900 !important; padding:2px 8px; border-radius:6px; border:1.5px solid #94a3b8 !important;">⚪ इनएक्टिव साथी</span>'}
              <span style="background:#eff6ff; color:#1d4ed8; font-size:0.72rem; font-weight:900; padding:2px 8px; border-radius:6px; border:1px solid #bfdbfe;">🆔 आरोग्यम ID: ${ensureAarogyamTeamId(member)}</span>
              ${netsurfId ? `<span style="background:#fef3c7; color:#92400e; font-size:0.72rem; font-weight:900; padding:2px 8px; border-radius:6px; border:1px solid #fde68a;">💼 नेटसर्फ ID: ${netsurfId}</span>` : ''}
            </div>
            <span style="font-size:0.80rem; color:#000000; font-weight:800; display:block; margin-top:3px;">
              📱 ${mob} ${place ? '• 📍 ' + place : ''}
            </span>
          </div>

          <div style="display:flex; gap:6px;">
            <button type="button" onclick="window.AarogyamETailer.directFillToKhataForm('${mob}')" style="background:#ffffff; color:#dc2626; border:1.5px solid #fecaca; padding:6px 10px; border-radius:6px; font-size:0.75rem; font-weight:800; cursor:pointer; display:flex; align-items:center; gap:4px;">
              <span>📕</span> <span>खाता</span>
            </button>
            <button type="button" onclick="window.open('https://api.whatsapp.com/send?phone=91${mob}&text=${encodeURIComponent('नमस्ते ' + name + ' जी! आरोग्यम इंडिया टीम में आपका स्वागत है।')}', '_blank')" style="background:#16a34a; color:#ffffff; border:none; padding:6px 12px; border-radius:6px; font-size:0.75rem; font-weight:800; cursor:pointer; display:flex; align-items:center; gap:4px;">
              <span>💬</span> <span>WhatsApp</span>
            </button>
            <button type="button" onclick="window.location.href='tel:${mob}'" style="background:#0284c7; color:#ffffff; border:none; padding:6px 10px; border-radius:6px; font-size:0.75rem; font-weight:800; cursor:pointer;">
              <span>📞</span> <span>कॉल</span>
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderAutoshipTracker() {
    const listWrap = document.getElementById('autoshipTrackerList');
    if (!listWrap) return;

    const customers = [
      { name: 'रामलाल पाटीदार', phone: '9826011223', currentMonth: 5, avgOrder: 2500, giftFree: 'Stimrich (1L) + Bio99 (500ml)' },
      { name: 'दिनेश जाट', phone: '9826033445', currentMonth: 4, avgOrder: 1800, giftFree: 'CFC Plus (1kg) Combo' },
      { name: 'सुरेश पटेल', phone: '9826055667', currentMonth: 2, avgOrder: 3200, giftFree: 'Naturamore Family Pack' }
    ];

    listWrap.innerHTML = customers.map(c => `
      <div style="background:var(--bg-card);border:1.5px solid ${c.currentMonth >= 5 ? '#f59e0b' : 'var(--border-card)'};border-radius:12px;padding:14px;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <strong style="color:var(--text-title);font-size:0.95rem;">${c.name}</strong>
            <span style="font-size:0.75rem;color:var(--text-muted);margin-left:6px;">📱 ${c.phone}</span>
          </div>
          <span style="background:${c.currentMonth >= 5 ? '#f59e0b' : '#3b82f6'};color:#000;font-weight:900;padding:2px 8px;border-radius:12px;font-size:0.72rem;">
            महीना ${c.currentMonth} / 6
          </span>
        </div>
        <div style="font-size:0.78rem;color:#fde047;margin-top:6px;">
          🎁 6वें महीने का मुफ़्त गिफ्ट: <strong>${c.giftFree}</strong>
        </div>
        <div style="margin-top:8px;">
          <button type="button" class="btn-royal-blue btn-royal-blue-sm" style="width:100%;" onclick="window.AarogyamETailer.sendAutoshipAlertWhatsApp('${c.name}', '${c.phone}', ${c.currentMonth}, '${c.giftFree}')">
            <span>📲 किसान को 6th Month Free गिफ्ट अलर्ट भेजें</span>
          </button>
        </div>
      </div>
    `).join('');
  }

  // -------------------------------------------------------------
  // 11. TAB 4: DSR COUNTERS, GOALS & CHARTS
  // -------------------------------------------------------------
  function renderDsrCounters() {
    const dsr = vault.dsr_counters || {};
    const countFarmers = document.getElementById('dsrCountFarmers');
    const countStp = document.getElementById('dsrCountStp');
    const countDemo = document.getElementById('dsrCountDemo');
    const countOrder = document.getElementById('dsrCountOrder');

    if (countFarmers) countFarmers.textContent = dsr.farmers_met || 0;
    if (countStp) countStp.textContent = dsr.plans_shown || 0;
    if (countDemo) countDemo.textContent = dsr.followups_done || 0;
    if (countOrder) countOrder.textContent = `₹${(dsr.orders_closed || 0).toLocaleString('en-IN')}`;
  }

  function renderTodoList() {
    const listWrap = document.getElementById('dsrTodoListContainer');
    if (!listWrap) return;
    const tasks = vault.todo_tasks || [];

    listWrap.innerHTML = tasks.map((t, idx) => `
      <div style="display:flex;justify-content:space-between;align-items:center;background:var(--bg-card-inner);padding:8px 12px;border-radius:8px;margin-bottom:6px;border:1px solid var(--border-subtle);">
        <label style="display:flex;align-items:center;gap:8px;font-size:0.82rem;color:${t.done ? 'var(--text-muted)' : 'var(--text-main)'};text-decoration:${t.done ? 'line-through' : 'none'};cursor:pointer;">
          <input type="checkbox" ${t.done ? 'checked' : ''} onchange="window.AarogyamETailer.toggleTodoTask(${idx})">
          <span>${t.title}</span>
        </label>
        <button type="button" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:0.9rem;" onclick="window.AarogyamETailer.deleteTodoTask(${idx})">🗑️</button>
      </div>
    `).join('');
  }

  function renderGrowthAnalyticsChart() {
    const canvas = document.getElementById('growthAnalyticsCanvas');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width = canvas.parentElement.clientWidth || 320;
    const height = canvas.height = 160;

    ctx.clearRect(0, 0, width, height);

    const data = [18000, 42000, 88000, 145000];
    const maxVal = 160000;
    const stepX = (width - 60) / (data.length - 1);

    // Draw Line
    ctx.beginPath();
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3;
    data.forEach((val, i) => {
      const x = 30 + i * stepX;
      const y = height - 25 - (val / maxVal) * (height - 50);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Draw Points
    data.forEach((val, i) => {
      const x = 30 + i * stepX;
      const y = height - 25 - (val / maxVal) * (height - 50);
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
    });
  }

  function renderTargetReverseCalculator() {
    const targetIncome = vault.target_income || 25000;
    const retailNeeded = Math.round(targetIncome * 0.4);
    const matchingNeeded = Math.round((targetIncome * 0.6) / 0.03);
    const consumersNeeded = Math.ceil(retailNeeded / 2000);

    const consumersEl = document.getElementById('calcConsumersNeeded');
    const retailEl = document.getElementById('calcRetailNeeded');
    const matchingEl = document.getElementById('calcMatchingNeeded');

    if (consumersEl) consumersEl.textContent = `${consumersNeeded} किसान`;
    if (retailEl) retailEl.textContent = `₹${retailNeeded.toLocaleString('en-IN')}`;
    if (matchingEl) matchingEl.textContent = `₹${matchingNeeded.toLocaleString('en-IN')}`;
  }

  // -------------------------------------------------------------
  // 12. TAB 5: SUCCESS PATH, DATES & CUSTOM PLANS
  // -------------------------------------------------------------
  function getCareerLadderList() {
    if (careerLadderData && Array.isArray(careerLadderData.career_ladder)) {
      return careerLadderData.career_ladder;
    }
    return [
      { level: 1, id: "rank_pro_etailer", name: "प्रो ई-टेलर (Pro eTailer)", badge: "PRO eTAILER", color: "#38bdf8", target_desc: "₹5,000 की परचेज / ID एक्टिवेशन", reward_xp: 100, perks: "5%-10% रिटेल डिस्काउंट", icon: "🌱" },
      { level: 2, id: "rank_rock_star", name: "रॉक स्टार (Rock Star)", badge: "ROCK STAR", color: "#f59e0b", target_desc: "₹8,000 डायरेक्ट पर्सनल रिटेल टर्नओवर", reward_xp: 250, perks: "🔥 15% शुक्रवार रिटेल कमिशन अनलॉक", icon: "⭐" },
      { level: 3, id: "rank_bc", name: "बिज़नेस कंसलटेंट (BC)", badge: "BC LEADER", color: "#10b981", target_desc: "Team 1: ₹10,000 | Team 2: ₹10,000 मैचिंग", reward_xp: 500, perks: "3% बाइनरी मैचिंग + G1 3%", icon: "💼" },
      { level: 4, id: "rank_sbc", name: "सीनियर BC (SBC)", badge: "SENIOR BC", color: "#8b5cf6", target_desc: "3 महीने में Team 1: ₹1L | Team 2: ₹1L मैचिंग", reward_xp: 1200, perks: "4% मैचिंग + लीडरशिप पिन", icon: "🏆" },
      { level: 5, id: "rank_fastrack", name: "फास्ट ट्रैक अचीवर (Fast Track)", badge: "FAST TRACK", color: "#ec4899", target_desc: "Team 1: ₹3L | Team 2: ₹3L प्रति साइकल", reward_xp: 2500, perks: "5% मैचिंग + रेजिडेंशियल ट्रिप", icon: "🚀" },
      { level: 6, id: "rank_club_elite", name: "क्लब एलीट लीडर (Club Elite)", badge: "CLUB ELITE", color: "#06b6d4", target_desc: "Team 1: ₹15L | Team 2: ₹15L प्रति साइकल", reward_xp: 5000, perks: "5% मैचिंग + कार फंड", icon: "👑" },
      { level: 7, id: "rank_cap_summit", name: "₹8,19,250 15-दिन कैप शिखर", badge: "CAP SUMMIT", color: "#fbbf24", target_desc: "Team 1: ₹81.92L | Team 2: ₹81.92L मैचिंग", reward_xp: 10000, perks: "₹8,19,250 प्रति 15 दिन उच्चतम पे-आउट", icon: "🎖️" },
      { level: 8, id: "rank_crore_legend", name: "₹1 करोड़ लेजेंडरी समिट क्लब", badge: "1 CRORE LEGEND", color: "#e0e7ff", target_desc: "कुल क्युमुलेटिव कमाई ₹1,00,00,000 पार करना", reward_xp: 25000, perks: "हॉल ऑफ़ फेम लेजेंड ट्रॉफी + रॉयल्टी क्लब", icon: "💎" }
    ];
  }

  function renderCareerLadderAndSuccessPath() {
    const list = getCareerLadderList();
    const completedRanks = vault.completed_ranks || ['rank_pro_etailer'];

    // Render Career Nodes
    const nodesContainer = document.getElementById('careerLadderNodesContainer');
    if (nodesContainer) {
      nodesContainer.innerHTML = list.map(r => {
        const isDone = completedRanks.includes(r.id);
        const rankColor = r.color || '#3b82f6';
        return `
          <div class="path-node-card ${isDone ? 'completed' : ''}" data-rank-id="${r.id}" style="--rank-color:${rankColor};">
            <div class="path-node-icon-wrap" style="background:${rankColor}20;border:1.5px solid ${rankColor};color:${rankColor};">${isDone ? '👑' : r.icon}</div>
            <div style="flex:1;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
                <h4 class="path-node-title" style="font-size:0.96rem;font-weight:900;margin:0;">${r.name}</h4>
                <span class="path-node-status-badge ${isDone ? 'done' : 'target'}">
                  ${isDone ? '✅ अचीव्ड' : '🎯 आगामी लक्ष्य'}
                </span>
              </div>
              <div class="path-node-desc" style="font-size:0.82rem;margin-top:4px;">🎯 ${r.target_desc}</div>
              <div class="path-node-perks" style="font-size:0.8rem;margin-top:2px;">🎁 ${r.perks}</div>
              <div style="margin-top:8px;display:flex;justify-content:space-between;align-items:center;">
                <span class="path-node-xp">+${r.reward_xp} XP</span>
                ${!isDone ? `
                  <button type="button" class="btn-royal-blue btn-royal-blue-sm" onclick="window.AarogyamETailer.completeCareerRank('${r.id}', ${r.reward_xp})">
                    <span>✓ पूरा हुआ</span>
                  </button>
                ` : ''}
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    renderCustomPlansAndOffers();
  }

  function renderCustomPlansAndOffers() {
    const wrap = document.getElementById('userCustomPlansContainer');
    if (!wrap) return;

    let plans = [];
    try {
      plans = JSON.parse(localStorage.getItem('AI_ADMIN_CUSTOM_PLANS') || '[]');
    } catch (e) { }

    if (!plans || !plans.length) {
      plans = [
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
      ];
    }

    wrap.innerHTML = plans.map(p => {
      const targetVal = Number(p.matching_target) || 300000;
      const currentTurnover = vault.fortnight_turnover || 0;
      const progressPercent = Math.min(100, Math.round((currentTurnover / targetVal) * 100));

      return `
        <div style="background:var(--bg-card);border:1.5px solid #f59e0b;border-radius:12px;padding:14px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
              <h4 style="color:var(--text-title);font-size:0.92rem;margin:0;font-weight:800;">${p.title}</h4>
              <span style="font-size:0.65rem;background:#3b82f622;color:#60a5fa;border:1px solid #3b82f6;padding:2px 6px;border-radius:4px;white-space:nowrap;">${p.type || 'Offer'}</span>
            </div>
            
            <div style="margin-top:6px;font-size:0.78rem;color:#34d399;font-weight:800;">
              🎯 मैचिंग लक्ष्य: ₹${targetVal.toLocaleString('en-IN')}
            </div>
            <div style="font-size:0.75rem;color:#fde047;margin-top:2px;">
              🎁 रिवॉर्ड: ${p.reward}
            </div>

            <div style="margin-top:8px;">
              <div style="display:flex;justify-content:space-between;font-size:0.7rem;color:var(--text-muted);margin-bottom:2px;">
                <span>प्रगति (₹${currentTurnover.toLocaleString('en-IN')})</span>
                <span style="color:#fbbf24;font-weight:800;">${progressPercent}%</span>
              </div>
              <div style="background:var(--border-subtle);height:6px;border-radius:4px;overflow:hidden;">
                <div style="background:linear-gradient(90deg, #f59e0b, #10b981);height:100%;width:${progressPercent}%;"></div>
              </div>
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
            <span style="font-size:0.7rem;color:var(--text-muted);">⏳ ${p.deadline || 'खुली अवधि'}</span>
            <button type="button" class="btn-royal-blue btn-royal-blue-sm" style="padding:3px 8px;font-size:0.72rem;" onclick="window.AarogyamETailer.openIncomeLogModal()">
              <span>+ दर्ज करें</span>
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  // -------------------------------------------------------------
  // 13. TAB 6: AUDIO TRAINING & LIVE PROGRESS AUDIO PLAYER
  // -------------------------------------------------------------
  function cleanTextForSpeech(text) {
    if (!text) return '';
    return text
      .replace(/[*_#`~>]/g, '')
      .replace(/[\[\]\(\)\{\}]/g, ' ')
      .replace(/[•★✅👉🎧🎙️📌💡🔥🚀⚡💊🌾🐄🥛💰🎯]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getHighConfidenceHindiVoice() {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    const naturalHindi = voices.find(v => (v.lang.startsWith('hi') || v.lang === 'hi-IN') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Swara') || v.name.includes('Madhur') || v.name.includes('Neural') || v.name.includes('Female')));
    if (naturalHindi) return naturalHindi;
    const standardHi = voices.find(v => v.lang === 'hi-IN' || v.lang.startsWith('hi'));
    if (standardHi) return standardHi;
    return voices.find(v => v.lang === 'en-IN' || v.name.includes('India')) || null;
  }

  function getNextAudioLesson(currentId) {
    let allLessons = (publishedAudioLessons && publishedAudioLessons.length) ? publishedAudioLessons : DEFAULT_AUDIO_LESSONS;
    try {
      const adminLessons = JSON.parse(localStorage.getItem('AI_ADMIN_AUDIO_LESSONS') || '[]');
      if (Array.isArray(adminLessons) && adminLessons.length) allLessons = adminLessons;
    } catch (e) { }

    const filteredList = activeAudioCategory === 'all'
      ? allLessons
      : allLessons.filter(l => l.category === activeAudioCategory);

    if (!filteredList || !filteredList.length) return null;
    const idx = filteredList.findIndex(l => l.id === currentId);
    if (idx !== -1 && idx < filteredList.length - 1) {
      return filteredList[idx + 1];
    }
    return null;
  }

  function getPrevAudioLesson(currentId) {
    let allLessons = (publishedAudioLessons && publishedAudioLessons.length) ? publishedAudioLessons : DEFAULT_AUDIO_LESSONS;
    try {
      const adminLessons = JSON.parse(localStorage.getItem('AI_ADMIN_AUDIO_LESSONS') || '[]');
      if (Array.isArray(adminLessons) && adminLessons.length) allLessons = adminLessons;
    } catch (e) { }

    const filteredList = activeAudioCategory === 'all'
      ? allLessons
      : allLessons.filter(l => l.category === activeAudioCategory);

    if (!filteredList || !filteredList.length) return null;
    const idx = filteredList.findIndex(l => l.id === currentId);
    if (idx > 0) {
      return filteredList[idx - 1];
    }
    return null;
  }

  function autoPlayNextAudio() {
    const nextLesson = getNextAudioLesson(currentPlayingLessonId);
    if (nextLesson) {
      showToast(`⏭️ अगला पाठ: ${nextLesson.title.slice(0, 24)}...`, "info");
      setTimeout(() => {
        window.AarogyamETailer.playAudioWithProgressBar(
          nextLesson.id,
          nextLesson.title,
          nextLesson.speaker || 'आरोग्यम लीडर',
          nextLesson.summary || nextLesson.title,
          nextLesson.audio_url || ''
        );
      }, 1000);
    } else {
      window.AarogyamETailer.stopAllAudio();
      showToast("🎉 सभी पाठ पूरे हुए!", "success");
    }
  }

  function renderTrainingHub(filterCat) {
    const audioWrap = document.getElementById('audioTrainingLessonsList');
    if (!audioWrap) return;

    if (filterCat !== undefined) {
      activeAudioCategory = filterCat;
    }

    let allLessons = (publishedAudioLessons && publishedAudioLessons.length) ? publishedAudioLessons : DEFAULT_AUDIO_LESSONS;
    try {
      const adminLessons = JSON.parse(localStorage.getItem('AI_ADMIN_AUDIO_LESSONS') || '[]');
      if (Array.isArray(adminLessons) && adminLessons.length) {
        allLessons = adminLessons;
      }
    } catch (e) { }

    const categories = [
      { id: 'all', label: `🌟 सभी (${allLessons.length})`, count: allLessons.length },
      { id: 'tutorial', label: `📱 आरोग्यम ट्यूटोरियल्स (${allLessons.filter(l => l.category === 'tutorial').length})`, count: allLessons.filter(l => l.category === 'tutorial').length },
      { id: 'company', label: `🏢 कंपनी प्रोफाइल (${allLessons.filter(l => l.category === 'company').length})`, count: allLessons.filter(l => l.category === 'company').length },
      { id: 'biofit', label: `🌾 कृषि बायोफिट (${allLessons.filter(l => l.category === 'biofit').length})`, count: allLessons.filter(l => l.category === 'biofit').length },
      { id: 'cfc', label: `🐄 पशुपालन (${allLessons.filter(l => l.category === 'cfc').length})`, count: allLessons.filter(l => l.category === 'cfc').length },
      { id: 'naturamore', label: `💊 स्वास्थ्य (${allLessons.filter(l => l.category === 'naturamore').length})`, count: allLessons.filter(l => l.category === 'naturamore').length },
      { id: 'herbs_more', label: `💄 ब्यूटी & स्किन (${allLessons.filter(l => l.category === 'herbs_more').length})`, count: allLessons.filter(l => l.category === 'herbs_more').length }
    ];

    const displayLessons = activeAudioCategory === 'all'
      ? allLessons
      : allLessons.filter(l => l.category === activeAudioCategory);

    let playerHtml = `
      <!-- Active Live Audio Player Widget -->
      <div class="audio-player-widget" id="universalAudioPlayerWidget" style="background:linear-gradient(135deg, rgba(30,58,138,0.25), rgba(15,23,42,0.6));border:1.5px solid #3b82f6;border-radius:14px;padding:16px;margin-bottom:16px;box-shadow:0 8px 24px rgba(0,0,0,0.3);">
        <div class="audio-player-header" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div class="audio-track-title" style="display:flex;align-items:center;gap:8px;">
            <span id="activePlayerTitle" style="font-weight:900;font-size:0.95rem;color:var(--text-title);">🎙️ 1. नेटसर्फ कंपनी प्रोफाइल & 25 साल की विरासत</span>
            <div class="audio-equalizer" id="activePlayerEqualizer">
              <span class="eq-bar"></span>
              <span class="eq-bar"></span>
              <span class="eq-bar"></span>
              <span class="eq-bar"></span>
            </div>
          </div>
          <span id="activePlayerSpeaker" style="font-size:0.75rem; color:#38bdf8; font-weight:800;">🎙️ AI मास्टर वॉयस</span>
        </div>

        <!-- Live Progress Track & Interactive Scrubber -->
        <div class="audio-progress-container" onclick="window.AarogyamETailer.seekAudioProgress(event, this)" style="cursor:pointer;padding:6px 0;">
          <div class="audio-progress-track" style="background:rgba(255,255,255,0.15);height:7px;border-radius:4px;overflow:hidden;">
            <div class="audio-progress-fill" id="universalAudioProgressFill" style="background:linear-gradient(90deg, #38bdf8, #3b82f6);height:100%;width: 0%;"></div>
          </div>
        </div>

        <div class="audio-time-row" style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--text-muted);margin-bottom:8px;">
          <span id="audioCurrentTimeDisplay">00:00</span>
          <span id="audioTotalDurationDisplay">03:40</span>
        </div>

        <div class="audio-controls-row" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="btn-royal-blue btn-royal-blue-sm" style="padding:5px 8px;" onclick="window.AarogyamETailer.playPrevAudio()" title="पिछला ऑडियो">
              <span>⏮️</span>
            </button>
            <button type="button" class="btn-royal-blue btn-royal-blue-sm" id="btnUniversalPlayPause" onclick="window.AarogyamETailer.togglePlayPauseAudio()">
              <span id="universalPlayPauseIcon">▶️ चलाएं</span>
            </button>
            <button type="button" class="btn-royal-blue btn-royal-blue-sm" style="padding:5px 8px;" onclick="window.AarogyamETailer.playNextAudio()" title="अगला ऑडियो">
              <span>⏭️</span>
            </button>
            <button type="button" class="btn-royal-blue btn-royal-blue-sm" style="background:#475569 !important; border:none; padding:5px 8px;" onclick="window.AarogyamETailer.stopAllAudio()" title="स्टॉप">
              <span>⏹️</span>
            </button>
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn-action-green" style="padding:5px 10px;font-size:0.75rem;" onclick="window.AarogyamETailer.shareTrainingWhatsApp(audioState.currentTitle, audioState.currentSummary, currentPlayingLessonId)">
              <span>📲 WhatsApp</span>
            </button>
            <button type="button" class="btn-royal-blue btn-royal-blue-sm" style="padding:5px 10px;font-size:0.75rem;background:#3b82f6;" onclick="window.AarogyamETailer.shareTrainingNative(audioState.currentTitle, audioState.currentSummary, currentPlayingLessonId)">
              <span>🌐 शेयर</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Category Filter Pills -->
      <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:8px;margin-bottom:14px;flex-wrap:wrap;">
        ${categories.map(c => `
          <button type="button" onclick="window.AarogyamETailer.filterTrainingHub('${c.id}')" style="background:${activeAudioCategory === c.id ? '#1d4ed8' : 'var(--bg-card)'};color:${activeAudioCategory === c.id ? '#ffffff' : 'var(--text-muted)'};border:1.5px solid ${activeAudioCategory === c.id ? '#1d4ed8' : 'var(--border-subtle)'};padding:6px 12px;border-radius:20px;font-size:0.76rem;font-weight:800;cursor:pointer;white-space:nowrap;transition:all 0.2s ease;">
            ${c.label}
          </button>
        `).join('')}
      </div>

      <div style="font-size:0.88rem; font-weight:800; margin:6px 0 12px 0; color:var(--text-title); display:flex; justify-content:space-between; align-items:center;">
        <span>📚 उपलब्ध ऑडियो लेसन्स (${displayLessons.length}):</span>
        <span style="font-size:0.72rem;color:var(--text-muted);">ऑटो-प्ले प्लेलिस्ट सक्रिय</span>
      </div>
    `;

    audioWrap.innerHTML = playerHtml + (displayLessons.length === 0 ? `
      <div style="text-align:center;padding:24px;color:var(--text-muted);font-size:0.85rem;">
        इस श्रेणी में कोई ऑडियो नहीं मिला।
      </div>
    ` : displayLessons.map(l => `
      <div class="audio-card-item" style="background:var(--bg-card);border:1.5px solid var(--border-card);border-radius:12px;padding:14px;margin-bottom:12px;transition:all 0.2s ease;box-shadow:0 2px 8px rgba(0,0,0,0.06);">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <div>
            <h4 style="color:var(--text-title);font-size:0.94rem;margin:0 0 4px 0;font-weight:900;line-height:1.3;">${l.title}</h4>
            <span style="font-size:0.74rem;color:#38bdf8;font-weight:800;background:var(--bg-card-inner);padding:2px 8px;border-radius:6px;display:inline-block;">🎙️ ${l.speaker || 'आरोग्यम लीडर'} • ⏱️ ${l.duration || '3:00 Min'}</span>
          </div>
          <span style="font-size:1.4rem;">🎧</span>
        </div>
        <p style="font-size:0.8rem;color:var(--text-main);margin:10px 0;line-height:1.5;background:var(--bg-card-inner);padding:10px;border-radius:8px;border-left:3px solid #3b82f6;">
          ${l.summary || ''}
        </p>
        
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:10px;">
          <button type="button" class="btn-royal-blue btn-royal-blue-sm" style="padding:6px 6px;font-size:0.75rem;justify-content:center;" onclick="window.AarogyamETailer.playAudioWithProgressBar('${l.id}', \`${(l.title).replace(/`/g, '\\`')}\`, '${l.speaker || 'ट्रेनर'}', \`${(l.summary || l.title).replace(/`/g, '\\`')}\`, '${l.audio_url || ''}')">
            <span id="play-icon-${l.id}">▶️ सुनें</span>
          </button>
          <button type="button" class="btn-action-green" style="padding:6px 6px;font-size:0.75rem;justify-content:center;" onclick="window.AarogyamETailer.shareTrainingWhatsApp(\`${(l.title).replace(/`/g, '\\`')}\`, \`${(l.summary || '').replace(/`/g, '\\`')}\`, '${l.id}')">
            <span>📲 WhatsApp</span>
          </button>
          <button type="button" class="btn-royal-blue btn-royal-blue-sm" style="padding:6px 6px;font-size:0.75rem;background:#3b82f6;justify-content:center;" onclick="window.AarogyamETailer.shareTrainingNative(\`${(l.title).replace(/`/g, '\\`')}\`, \`${(l.summary || '').replace(/`/g, '\\`')}\`, '${l.id}')">
            <span>🌐 अन्य शेयर</span>
          </button>
        </div>
      </div>
    `).join(''));
  }

  // -------------------------------------------------------------
  // 14. STORAGE & CLOUD SYNC (Midnight Auto-Sync)
  // -------------------------------------------------------------
  function getMsUntilMidnight() {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    return midnight.getTime() - now.getTime();
  }

  function setupMidnightAutoSyncSchedule() {
    setTimeout(function runMidnightSync() {
      try {
        if (typeof checkAndRunWhatsAppDailyBackupAsync === 'function') {
          checkAndRunWhatsAppDailyBackupAsync(true);
        } else {
          syncVaultToCloud(true);
        }
      } catch (_) { }
      setInterval(() => {
        try {
          if (typeof checkAndRunWhatsAppDailyBackupAsync === 'function') {
            checkAndRunWhatsAppDailyBackupAsync(true);
          } else {
            syncVaultToCloud(true);
          }
        } catch (_) { }
      }, 24 * 60 * 60 * 1000);
    }, getMsUntilMidnight());
  }

  async function syncVaultToCloud(isSilent) {
    if (typeof manualCloudBackupNow === 'function') {
      return await manualCloudBackupNow(Boolean(isSilent));
    }
    const syncBtn = document.getElementById('hudSyncBtn');
    if (syncBtn) {
      syncBtn.innerHTML = '<span>⏳ सिंक...</span>';
    }

    try {
      if (window.supabase && typeof window.supabase.createClient === 'function') {
        const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
        const payload = {
          user_mobile: vault.user_mobile || 'AI_GUEST_' + Date.now(),
          distributor_name: vault.distributor_name,
          share_id: vault.share_id,
          current_cycle_id: vault.current_cycle_id,
          friday_retail_total: vault.friday_retail_total,
          fortnight_turnover: vault.fortnight_turnover,
          khata_ledger_json: vault.khata_records,
          dsr_counters_json: vault.dsr_counters,
          last_synced_at: new Date().toISOString()
        };
        await client.from('retail_distributor_vault').upsert([payload], { onConflict: 'user_mobile' });
      }
      vault.last_synced_at = new Date().toISOString();
      saveLocalVault();
      if (!isSilent) showToast("🎉 क्लाउड बैकअप सुरक्षित हो गया!", "success");
    } catch (e) {
      if (!isSilent) showToast("💾 डेटा मोबाइल में सुरक्षित है!", "info");
    } finally {
      if (syncBtn) syncBtn.innerHTML = '<span>⚡ सिंक</span>';
    }
  }

  function showToast(msg, type) {
    let t = document.getElementById('gamingToastNotification');
    if (!t) {
      t = document.createElement('div');
      t.id = 'gamingToastNotification';
      t.style.cssText = 'position:fixed;bottom:25px;left:50%;transform:translateX(-50%);background:#10b981;color:#000;padding:10px 20px;border-radius:25px;font-weight:800;font-size:0.85rem;z-index:99999;box-shadow:0 6px 20px rgba(0,0,0,0.5);text-align:center;';
      document.body.appendChild(t);
    }
    t.style.background = (type === 'success') ? '#10b981' : '#3b82f6';
    t.textContent = msg;
    t.style.display = 'block';
    setTimeout(() => { t.style.display = 'none'; }, 3000);
  }

  // -------------------------------------------------------------
  // 14.1 SMART DEEP LINK & LEAD CAPTURE ENGINE (ZERO EGRESS)
  // -------------------------------------------------------------
  function getPublicShareBaseUrl() {
    const origin = window.location.origin || '';
    if (origin.includes('localhost') || origin.includes('127.0.0.1') || origin.includes('file:')) {
      return 'https://aarogyam-india.pages.dev/pages/smart-etailer.html';
    }
    return `${origin}${window.location.pathname}`;
  }

  function handleDeepLinkedAudio(audioId) {
    const allLessons = (publishedAudioLessons && publishedAudioLessons.length) ? publishedAudioLessons : DEFAULT_AUDIO_LESSONS;
    const lesson = allLessons.find(l => l.id === audioId) || allLessons[0];
    if (!lesson) return;

    pendingAudioLesson = lesson;
    const modal = document.getElementById('leadCaptureAudioModal');
    const titleEl = document.getElementById('leadModalAudioTitle');
    const spkEl = document.getElementById('leadModalAudioSpeaker');
    const formView = document.getElementById('leadModalFormView');
    const directView = document.getElementById('leadModalDirectPlayView');
    const welcomeEl = document.getElementById('leadModalWelcomeUser');

    if (titleEl) titleEl.textContent = lesson.title;
    if (spkEl) spkEl.textContent = `🎙️ ${lesson.speaker || 'आरोग्यम लीडर'} • ⏱️ ${lesson.duration || '3:00 Min'}`;

    // Check if user is already registered or captured
    const guestInfo = JSON.parse(localStorage.getItem('AI_GUEST_INFO') || 'null');
    const isRegistered = Boolean(vault.user_mobile || (guestInfo && guestInfo.phone));
    const userName = vault.distributor_name || (guestInfo && guestInfo.name) || 'साथी';

    if (isRegistered) {
      if (formView) formView.style.display = 'none';
      if (directView) directView.style.display = 'block';
      if (welcomeEl) welcomeEl.textContent = `🎉 स्वागत है ${userName} जी! ऑडियो सुनने के लिए नीचे टैप करें:`;
    } else {
      if (formView) formView.style.display = 'block';
      if (directView) directView.style.display = 'none';
    }

    if (modal) modal.classList.add('show');
  }

  function startPendingAudioPlay() {
    const modal = document.getElementById('leadCaptureAudioModal');
    if (modal) modal.classList.remove('show');
    if (pendingAudioLesson) {
      window.AarogyamETailer.playAudioWithProgressBar(
        pendingAudioLesson.id,
        pendingAudioLesson.title,
        pendingAudioLesson.speaker || 'आरोग्यम लीडर',
        pendingAudioLesson.summary || pendingAudioLesson.title,
        pendingAudioLesson.audio_url || ''
      );
    }
  }

  async function submitLeadAndPlayAudio(event) {
    if (event) event.preventDefault();
    const nameEl = document.getElementById('leadGuestName');
    const phoneEl = document.getElementById('leadGuestPhone');
    const name = nameEl ? nameEl.value.trim() : '';
    const phone = phoneEl ? phoneEl.value.trim() : '';

    if (!name || !phone || phone.length < 10) {
      alert("कृपया सही 10 अंकों का व्हाट्सएप नंबर दर्ज करें!");
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const refCode = params.get('ref') || vault.share_id || 'DIRECT';

    // 1. Save Locally (Zero Latency & Egress-free Instant Unlock)
    const guestData = {
      name: name,
      phone: phone,
      referral_code: refCode,
      captured_at: new Date().toISOString(),
      audio_requested: pendingAudioLesson ? pendingAudioLesson.id : ''
    };
    localStorage.setItem('AI_GUEST_INFO', JSON.stringify(guestData));
    vault.user_mobile = phone;
    vault.distributor_name = name;
    saveLocalVault();

    // 2. Write-Only Zero Egress Sync to Supabase (Non-blocking async)
    try {
      if (window.supabase && typeof window.supabase.createClient === 'function') {
        const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
        client.from('retail_leads').insert([{
          lead_name: name,
          mobile: phone,
          referral_code: refCode,
          source: 'smart_etailer_audio_deeplink',
          details_json: { audio_id: pendingAudioLesson ? pendingAudioLesson.id : '' },
          created_at: new Date().toISOString()
        }]).then(() => { }).catch(() => { });
      }
    } catch (e) { }

    // 3. Close Modal
    const modal = document.getElementById('leadCaptureAudioModal');
    if (modal) modal.classList.remove('show');
    showToast(`🎉 स्वागत है ${name} जी! ऑडियो शुरू हो रहा है...`, "success");

    // 4. Play Audio Immediately
    if (pendingAudioLesson) {
      window.AarogyamETailer.playAudioWithProgressBar(
        pendingAudioLesson.id,
        pendingAudioLesson.title,
        pendingAudioLesson.speaker || 'आरोग्यम लीडर',
        pendingAudioLesson.summary || pendingAudioLesson.title,
        pendingAudioLesson.audio_url || ''
      );
    }
  }

  // -------------------------------------------------------------
  // 15. PUBLIC GLOBAL CONTROLLER EXPORT
  // -------------------------------------------------------------
  // =============================================================
  // SMART BUSINESS DIARY - ZERO EGRESS ENGINE
  // Dynamic Quotas | Single Form | Cashflow Manager | 1-Tap WhatsApp
  // =============================================================
  let currentEntityType = 'customer';
  let currentTeamStatus = 'prospect';
  let currentNeedCategory = 'कृषि व फसल रोग';
  let currentLedgerFilter = 'all';
  let currentIncomeTarget = Number(localStorage.getItem('AAROGYAM_INCOME_TARGET')) || 25000;

  // Cloud Config (Zero-Egress Cache with Supabase fallback)
  let diaryGlobalConfig = {
    free_limit: 50,
    active_limit: 500,
    paid_mode: 'freemium',
    pro_price: 49,
    download_perm: 'all',
    expense_module: 'enabled',
    wa_action: 'enabled'
  };

  try {
    const savedCfg = localStorage.getItem('SMART_ETAILER_GLOBAL_CONFIG');
    if (savedCfg) diaryGlobalConfig = { ...diaryGlobalConfig, ...JSON.parse(savedCfg) };
  } catch (_) { }

  // Sync Global Quotas in Background once (15-min sessionStorage guard)
  try {
    const lastGlobalCfgSync = Number(sessionStorage.getItem('AI_GLOBAL_CFG_SYNC_TS') || 0);
    if (!lastGlobalCfgSync || (Date.now() - lastGlobalCfgSync >= 900000) || !localStorage.getItem('SMART_ETAILER_GLOBAL_CONFIG')) {
      fetch('https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/site_configs?key=eq.SMART_ETAILER_GLOBAL_CONFIG&select=value&limit=1', {
        headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}`, 'Accept': 'application/json' }
      }).then(r => r.json()).then(arr => {
        try { sessionStorage.setItem('AI_GLOBAL_CFG_SYNC_TS', String(Date.now())); } catch (_) { }
        if (Array.isArray(arr) && arr[0] && arr[0].value) {
          const val = typeof arr[0].value === 'string' ? JSON.parse(arr[0].value) : arr[0].value;
          diaryGlobalConfig = { ...diaryGlobalConfig, ...val };
          localStorage.setItem('SMART_ETAILER_GLOBAL_CONFIG', JSON.stringify(diaryGlobalConfig));
          updateDiaryHeroLevel();
        }
      }).catch(() => { });
    }
  } catch (_) { }

  function getScopedDiaryKey(baseName) {
    const mob = getUserMobile();
    return mob ? `${baseName}_${mob}` : baseName;
  }

  function getDiaryStorageKey() {
    const mob = getUserMobile();
    return mob ? `AAROGYAM_SMART_DIARY_ENTRIES_${mob}` : `AAROGYAM_SMART_DIARY_ENTRIES_GUEST`;
  }

  function getLocalDiaryEntries() {
    try {
      const mob = getUserMobile();
      const key = getDiaryStorageKey();
      let val = localStorage.getItem(key);
      // Auto-seed user 7049294111 if empty (as requested)
      if ((!val || val === "[]") && mob === "7049294111") {
        const initialContacts = [
          {
            id: "demo_7049_1",
            name: "मोहन लाल पटेल",
            mobile: "9826112233",
            place: "पिपरिया",
            type: "customer",
            need: "crop_doctor",
            created_at: new Date().toISOString()
          },
          {
            id: "demo_7049_2",
            name: "दिनेश कुमार शर्मा",
            mobile: "9425114455",
            place: "सागर",
            type: "team",
            team_status: "joined",
            need: "business_plan",
            created_at: new Date().toISOString()
          }
        ];
        localStorage.setItem(key, JSON.stringify(initialContacts));
        val = JSON.stringify(initialContacts);
      }
      return JSON.parse(val || "[]");
    } catch (_) {
      return [];
    }
  }

  function getTodayIsoDateLocal() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function updateCloudBackupStatusBanner() {
    try {
      const el = document.getElementById('acCloudBackupStatusText');
      if (!el) return;
      const mob = getUserMobile();
      const lastDate = mob ? localStorage.getItem('AI_LAST_CLOUD_SYNC_DATE_' + mob) : '';
      const isDirty = mob ? localStorage.getItem('AI_CLOUD_DIRTY_' + mob) === '1' : false;
      if (lastDate && !isDirty) {
        el.textContent = `✅ अंतिम क्लाउड बैकअप: ${lastDate} (WhatsApp-स्टाइल ऑटो बैकअप चालू है)`;
        el.style.color = '#15803d';
      } else if (lastDate && isDirty) {
        el.textContent = `💾 अंतिम बैकअप: ${lastDate} • आज का नया डेटा मोबाइल में सुरक्षित है (रात 12 बजे / अगले दिन ऑटो-सेव या ऊपर बटन दबाएँ)`;
        el.style.color = '#166534';
      } else {
        el.textContent = `⏳ WhatsApp-स्टाइल बैकअप: रोज़ रात 12 बजे / अगले दिन नेट खुलने पर स्वतः क्लाउड बैकअप होता है — फ़ोन बदलने से पहले ऊपर बटन दबाकर तुरंत सेव भी कर सकते हैं।`;
        el.style.color = '#166534';
      }
    } catch (_) { }
  }

  function markMyTeamCloudDirty(mobOverride) {
    try {
      const mob = mobOverride || getUserMobile();
      if (!mob || mob.length !== 10) return;
      localStorage.setItem('AI_CLOUD_DIRTY_' + mob, '1');
      updateCloudBackupStatusBanner();
    } catch (_) { }
  }

  function isMyTeamSecurityUnlocked(mob) {
    try {
      if (!mob || mob.length !== 10) return true;
      const isAuthorizedAdminDevice =
        localStorage.getItem('AAROGYAM_SUPERADMIN_HARDWARE') === 'true'
        || sessionStorage.getItem('AAROGYAM_SUPERADMIN_HARDWARE') === 'true'
        || localStorage.getItem('admin_session') === 'true'
        || sessionStorage.getItem('admin_session') === 'true'
        || mob === '7974422572'
        || mob === '7049294111';
      if (isAuthorizedAdminDevice && localStorage.getItem('AI_ADMIN_TEST_BYPASS') === 'true') return true;
      const secActive = localStorage.getItem('AI_TEAM_SECURITY_ACTIVE_' + mob);
      if (secActive === 'false') return true;
      const unlockedFlag = localStorage.getItem('AI_TEAM_SECURITY_UNLOCKED_' + mob) || sessionStorage.getItem('AI_TEAM_SECURITY_UNLOCKED_' + mob);
      if (unlockedFlag === 'true' || unlockedFlag === '1') return true;
      const overlay = document.getElementById('aiTeamSecurityOverlay');
      if (secActive === null && (!overlay || overlay.style.display === 'none')) return true;
      return false;
    } catch (_) {
      return true;
    }
  }

  function getActiveNetsurfCycleMeta(refDateInput) {
    const now = refDateInput ? new Date(refDateInput) : new Date();
    const todayStr = getTodayIsoDateLocal();
    let admCfg = {};
    try { admCfg = JSON.parse(localStorage.getItem('AI_ADMIN_SMART_ETAILER_CONFIG') || '{}'); } catch (_) { }

    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const day = now.getDate();

    let cycleKey = '';
    let cycleMonth = '';
    let cycleHalf = 1;
    let defaultStart = '';
    let defaultEnd = '';
    let label = '';

    // Initial real-world Dec 2026 schedule: Nov closing extended till 16 Dec 2026, Dec C1 starts 17 Dec 2026
    if (todayStr <= '2026-12-16') {
      cycleKey = '2026-11-C2';
      cycleMonth = '2026-11';
      cycleHalf = 2;
      defaultStart = '2026-11-21';
      defaultEnd = '2026-12-16';
      label = 'नवंबर 2nd साइकिल (16 Dec तक)';
    } else if (todayStr >= '2026-12-17' && todayStr <= '2026-12-20') {
      cycleKey = '2026-12-C1';
      cycleMonth = '2026-12';
      cycleHalf = 1;
      defaultStart = '2026-12-17';
      defaultEnd = '2026-12-20';
      label = 'दिसंबर 1st साइकिल (17–20 Dec)';
    } else if (day >= 5 && day <= 20) {
      cycleMonth = `${y}-${String(m).padStart(2, '0')}`;
      cycleKey = `${cycleMonth}-C1`;
      cycleHalf = 1;
      defaultStart = `${cycleMonth}-05`;
      defaultEnd = `${cycleMonth}-20`;
      label = `${cycleMonth} (1st साइकिल: 5–20)`;
    } else {
      let cYear = y;
      let cMonth = m;
      if (day < 5) {
        cMonth -= 1;
        if (cMonth < 1) { cMonth = 12; cYear -= 1; }
      }
      cycleMonth = `${cYear}-${String(cMonth).padStart(2, '0')}`;
      cycleKey = `${cycleMonth}-C2`;
      cycleHalf = 2;
      let nextY = cYear;
      let nextM = cMonth + 1;
      if (nextM > 12) { nextM = 1; nextY += 1; }
      defaultStart = `${cycleMonth}-21`;
      defaultEnd = `${nextY}-${String(nextM).padStart(2, '0')}-05`;
      label = `${cycleMonth} (2nd साइकिल: 21–अगली 5)`;
    }

    // Admin override if configured for current active cycle
    if (admCfg.active_cycle_key) cycleKey = String(admCfg.active_cycle_key);
    const admStart = admCfg.official_cycle_start_date ? String(admCfg.official_cycle_start_date).split('T')[0] : '';
    const admEnd = admCfg.official_cycle_end_date ? String(admCfg.official_cycle_end_date).split('T')[0] : '';
    const startDate = admStart || defaultStart;
    const endDate = admEnd || defaultEnd;

    // Indian Financial Year Quarter (Q1 Apr-Jun, Q2 Jul-Sep, Q3 Oct-Dec, Q4 Jan-Mar)
    const [cmY, cmM] = (cycleMonth || `${y}-${String(m).padStart(2, '0')}`).split('-').map(Number);
    let fyQuarter = 'Q1';
    let fyStartYear = cmY;
    if (cmM >= 4 && cmM <= 6) { fyQuarter = 'Q1'; fyStartYear = cmY; }
    else if (cmM >= 7 && cmM <= 9) { fyQuarter = 'Q2'; fyStartYear = cmY; }
    else if (cmM >= 10 && cmM <= 12) { fyQuarter = 'Q3'; fyStartYear = cmY; }
    else { fyQuarter = 'Q4'; fyStartYear = cmY - 1; }
    const fyLabel = `FY ${fyStartYear}-${String((fyStartYear + 1) % 100).padStart(2, '0')}`;

    return { cycleKey, cycleMonth, cycleHalf, startDate, endDate, fyLabel, fyQuarter, label };
  }

  function collectMyTeamCloudStateSnapshot() {
    const mob = getUserMobile();
    const safeParse = (k, def) => {
      try {
        const raw = localStorage.getItem(k);
        return raw ? JSON.parse(raw) : def;
      } catch (_) { return def; }
    };
    return {
      radarTargets: getRadarTargets(),
      cashflow: safeParse(getScopedDiaryKey('AAROGYAM_SMART_CASHFLOW'), []),
      incomeCalc: safeParse(getScopedDiaryKey('SMART_ETAILER_INCOME_CALC'), null),
      todoTasks: safeParse(getScopedDiaryKey('AI_DIARY_TODO_TASKS'), []),
      customMsgs: safeParse(getScopedDiaryKey('AI_SAVED_CUSTOM_MSGS'), []),
      customFilters: safeParse(getScopedDiaryKey('AI_CUSTOM_FILTERS'), []),
      starredContacts: safeParse(getScopedDiaryKey('AI_DIARY_STARRED_CONTACTS'), []),
      hiddenContacts: safeParse(getScopedDiaryKey('AI_HIDDEN_CONTACTS'), []),
      todayCounts: safeParse(getScopedDiaryKey('AI_DIARY_TODAY_COUNTS'), {}),
      userPoints: Number(localStorage.getItem(getScopedDiaryKey('AI_DIARY_USER_POINTS')) || '0') || 0,
      myAccountPrevIncome: Number(localStorage.getItem(getScopedDiaryKey('AI_MY_ACCOUNT_PREV')) || '0') || 0,
      ownerMobile: mob || '',
      savedAt: new Date().toISOString()
    };
  }

  function applyMyTeamCloudStateSnapshot(mob, stateObj) {
    if (!mob || !stateObj || typeof stateObj !== 'object') return false;
    let restoredAny = false;
    const restoreIfLocalMissing = (scopedKey, cloudVal, isArrayCheck) => {
      if (cloudVal === undefined || cloudVal === null) return;
      if (isArrayCheck && (!Array.isArray(cloudVal) || cloudVal.length === 0)) return;
      const existingRaw = localStorage.getItem(scopedKey);
      const isExistingEmpty = !existingRaw || existingRaw === '[]' || existingRaw === '{}' || existingRaw === 'null';
      if (isExistingEmpty) {
        localStorage.setItem(scopedKey, typeof cloudVal === 'string' ? cloudVal : JSON.stringify(cloudVal));
        restoredAny = true;
      }
    };
    restoreIfLocalMissing(`AAROGYAM_SMART_CASHFLOW_${mob}`, stateObj.cashflow, true);
    restoreIfLocalMissing(`SMART_ETAILER_INCOME_CALC_${mob}`, stateObj.incomeCalc, false);
    restoreIfLocalMissing(`AI_DIARY_TODO_TASKS_${mob}`, stateObj.todoTasks, true);
    restoreIfLocalMissing(`AI_SAVED_CUSTOM_MSGS_${mob}`, stateObj.customMsgs, true);
    restoreIfLocalMissing(`AI_CUSTOM_FILTERS_${mob}`, stateObj.customFilters, true);
    restoreIfLocalMissing(`AI_DIARY_STARRED_CONTACTS_${mob}`, stateObj.starredContacts, true);
    restoreIfLocalMissing(`AI_HIDDEN_CONTACTS_${mob}`, stateObj.hiddenContacts, true);
    if (stateObj.todayCounts && typeof stateObj.todayCounts === 'object' && stateObj.todayCounts.date) {
      restoreIfLocalMissing(`AI_DIARY_TODAY_COUNTS_${mob}`, stateObj.todayCounts, false);
    }
    if (Number(stateObj.userPoints) > 0 && !localStorage.getItem(`AI_DIARY_USER_POINTS_${mob}`)) {
      localStorage.setItem(`AI_DIARY_USER_POINTS_${mob}`, String(stateObj.userPoints));
      restoredAny = true;
    }
    if (Number(stateObj.myAccountPrevIncome) > 0 && !localStorage.getItem(`AI_MY_ACCOUNT_PREV_${mob}`)) {
      localStorage.setItem(`AI_MY_ACCOUNT_PREV_${mob}`, String(stateObj.myAccountPrevIncome));
      restoredAny = true;
    }
    if (stateObj.radarTargets && typeof stateObj.radarTargets === 'object') {
      const rKey = `SMART_ETAILER_RADAR_TARGETS_${mob}`;
      let localR = null;
      try { localR = JSON.parse(localStorage.getItem(rKey) || 'null'); } catch (_) { }
      if (!localR || !localR.updatedAt) {
        localStorage.setItem(rKey, JSON.stringify(Object.assign({}, stateObj.radarTargets, { ownerMobile: mob })));
        restoredAny = true;
      }
    }
    return restoredAny;
  }

  async function manualCloudBackupNow(isSilent) {
    const btn = document.getElementById('btnManualCloudBackupNow');
    if (btn && !isSilent) {
      btn.disabled = true;
      btn.innerHTML = '<span>⏳</span> <span>क्लाउड में सेव हो रहा है...</span>';
    }
    try {
      const mob = getUserMobile();
      if (!mob || mob.length !== 10 || typeof SUPABASE_URL === 'undefined') {
        if (!isSilent && typeof showToast === 'function') showToast('⚠️ पहले अपने 10-अंकीय मोबाइल नंबर से लॉगिन करें!', 'warning');
        return false;
      }
      const entries = getLocalDiaryEntries();
      const stateSnapshot = collectMyTeamCloudStateSnapshot();
      const cycleMeta = getActiveNetsurfCycleMeta();
      const radarTargets = stateSnapshot.radarTargets || getRadarTargets();
      const totalAchievedNow = entries.reduce((acc, e) => acc + (Number(e.achieved_amount) || 0), 0) + (Number(radarTargets.salesAchieved) || 0);
      const totalExpCashflow = (Array.isArray(stateSnapshot.cashflow) ? stateSnapshot.cashflow : []).reduce((a, c) => a + (Number(c.amount) || 0), 0);

      const dsrMerged = Object.assign({}, vault.dsr_counters || {}, { radarTargets });
      vault.dsr_counters = dsrMerged;

      const diaryPayload = {
        mobile: mob,
        entries: JSON.stringify(entries),
        updated_at: new Date().toISOString()
      };
      const retailPayload = {
        user_mobile: mob,
        distributor_name: getUserDisplayName() || vault.distributor_name || '',
        share_id: getAppUserShareId() || vault.share_id || '',
        current_cycle_id: cycleMeta.cycleKey,
        active_cycle_key: cycleMeta.cycleKey,
        closing_status: 'open',
        friday_retail_total: Number(radarTargets.salesAchieved) || 0,
        fortnight_turnover: totalAchievedNow || totalExpCashflow || 0,
        // KhataBook syncs independently via public.khatabook_entries delta RPC (avoid duplicate Egress upload here)
        khata_ledger_json: [],
        dsr_counters_json: dsrMerged,
        myteam_state_json: stateSnapshot,
        last_synced_at: new Date().toISOString()
      };

      const headers = {
        'apikey': SUPABASE_KEY,
        'Authorization': 'Bearer ' + SUPABASE_KEY,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates'
      };

      const [r1, r2] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/smart_diary_vault?on_conflict=mobile`, { method: 'POST', headers, body: JSON.stringify(diaryPayload) }),
        fetch(`${SUPABASE_URL}/rest/v1/retail_distributor_vault?on_conflict=user_mobile`, { method: 'POST', headers, body: JSON.stringify(retailPayload) })
      ]);

      if (!r1.ok || !r2.ok) {
        if (!isSilent && typeof showToast === 'function') showToast('⚠️ क्लाउड सर्वर से उत्तर नहीं मिला, डेटा मोबाइल में सुरक्षित है।', 'warning');
        return false;
      }

      localStorage.setItem('AI_LAST_CLOUD_SYNC_DATE_' + mob, getTodayIsoDateLocal());
      localStorage.removeItem('AI_CLOUD_DIRTY_' + mob);
      updateCloudBackupStatusBanner();
      if (!isSilent && typeof showToast === 'function') {
        showToast('✅ पूरा डेटा सफलतापूर्वक क्लाउड में सेव हो गया! अब नया मोबाइल भी बदलने पर सुरक्षित रहेगा।', 'success');
      }
      return true;
    } catch (err) {
      if (!isSilent && typeof showToast === 'function') showToast('💾 ऑफ़लाइन — डेटा मोबाइल में सुरक्षित है!', 'info');
      return false;
    } finally {
      if (btn && !isSilent) {
        btn.disabled = false;
        btn.innerHTML = '<span>☁️</span> <span>Save Data</span>';
      }
    }
  }

  async function checkAndRunWhatsAppDailyBackupAsync(forceMidnight) {
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const mob = getUserMobile();
      if (!mob || mob.length !== 10 || !isMyTeamSecurityUnlocked(mob)) return;
      const today = getTodayIsoDateLocal();
      const lastDate = localStorage.getItem('AI_LAST_CLOUD_SYNC_DATE_' + mob) || '';
      const isDirty = localStorage.getItem('AI_CLOUD_DIRTY_' + mob) === '1';
      if ((lastDate !== today && (isDirty || !lastDate)) || (forceMidnight && isDirty)) {
        await manualCloudBackupNow(true);
      } else {
        updateCloudBackupStatusBanner();
      }
    } catch (_) { }
  }

  function saveLocalDiaryEntries(entries, skipCloudSync) {
    const key = getDiaryStorageKey();
    localStorage.setItem(key, JSON.stringify(entries));
    try { localStorage.removeItem("AAROGYAM_SMART_DIARY_ENTRIES"); } catch (_) { }
    if (!skipCloudSync) markMyTeamCloudDirty();
    try { updateDiaryHeroLevel(); } catch (_) { }
    try { render8LevelLockGrid(); } catch (_) { }
    try { renderEntryPageContactList(1); } catch (_) { }
    try { renderDiaryLedger(); } catch (_) { }
    try { loadKbEntriesFromSupabase(); } catch (_) { }
    try { renderDiaryFollowups(); } catch (_) { }
    try { if (typeof renderGrowthProjection === 'function') renderGrowthProjection(); } catch (_) { }
    try { if (typeof renderDirectTeamCards === 'function') renderDirectTeamCards(); } catch (_) { }
    try { if (typeof renderAutoshipTracker === 'function') renderAutoshipTracker(); } catch (_) { }
    try { if (typeof updateLiveAnnouncementTicker === 'function') updateLiveAnnouncementTicker(); } catch (_) { }
    try { renderCycleAndQuarterSection(); } catch (_) { }
  }

  function syncDiaryToVaultAsync(entries) {
    // Zero-Egress WhatsApp Model: mark dirty locally during daily 50+ remarks; batch upload at midnight/next-open, pre-logout, or manual button
    markMyTeamCloudDirty();
  }

  let lastRadarVaultPostTs = 0;
  function syncRadarTargetsToVaultAsync(radarObj) {
    try {
      const mob = getUserMobile();
      if (!mob || mob.length !== 10 || !radarObj || typeof SUPABASE_URL === 'undefined') return;
      markMyTeamCloudDirty(mob);
      const nowMs = Date.now();
      if (nowMs - lastRadarVaultPostTs < 30000) return; // 30s Zero-Egress debounce on rapid edits
      lastRadarVaultPostTs = nowMs;
      const stateSnapshot = collectMyTeamCloudStateSnapshot();
      stateSnapshot.radarTargets = radarObj;
      const dsrMerged = Object.assign({}, vault.dsr_counters || {}, { radarTargets: radarObj });
      vault.dsr_counters = dsrMerged;
      const cycleMeta = getActiveNetsurfCycleMeta();
      const payload = {
        user_mobile: mob,
        distributor_name: getUserDisplayName() || vault.distributor_name || '',
        share_id: getAppUserShareId() || vault.share_id || '',
        current_cycle_id: cycleMeta.cycleKey,
        active_cycle_key: cycleMeta.cycleKey,
        dsr_counters_json: dsrMerged,
        myteam_state_json: stateSnapshot,
        last_synced_at: new Date().toISOString()
      };
      if (typeof fetch === 'function') {
        fetch(`${SUPABASE_URL}/rest/v1/retail_distributor_vault?on_conflict=user_mobile`, {
          method: 'POST',
          headers: {
            'apikey': SUPABASE_KEY,
            'Authorization': 'Bearer ' + SUPABASE_KEY,
            'Content-Type': 'application/json',
            'Prefer': 'resolution=merge-duplicates'
          },
          body: JSON.stringify(payload)
        }).catch(() => { });
      }
    } catch (_) { }
  }

  function mergeActivityLogs(localLogs, cloudLogs) {
    const seen = new Set();
    const merged = [];
    const pushLog = (log) => {
      if (!log || typeof log !== 'object') return;
      const sig = `${log.timestamp || ''}|${log.type || ''}|${log.remark || ''}|${log.target_amount || 0}|${log.achieved_amount || 0}`;
      if (seen.has(sig)) return;
      seen.add(sig);
      merged.push(log);
    };
    (Array.isArray(localLogs) ? localLogs : []).forEach(pushLog);
    (Array.isArray(cloudLogs) ? cloudLogs : []).forEach(pushLog);
    merged.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
    return merged;
  }

  async function loadDiaryFromVaultAsync(forceRestore) {
    try {
      const mob = getUserMobile();
      if (!mob || mob.length !== 10 || typeof SUPABASE_URL === 'undefined') return;
      if (!isMyTeamSecurityUnlocked(mob)) return;
      if (!forceRestore && sessionStorage.getItem('AI_CLOUD_HYDRATED_' + mob) === '1') {
        updateCloudBackupStatusBanner();
        renderCycleAndQuarterSection();
        return;
      }

      sessionStorage.setItem('AI_CLOUD_HYDRATED_' + mob, '1');
      const headers = { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY };

      // 1. Single-pass fetch of smart_diary_vault, retail_distributor_vault & myteam_cycle_closings (Q1-Q4 history)
      const [diaryRes, retailRes, closingsRes] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/smart_diary_vault?mobile=eq.${encodeURIComponent(mob)}&select=entries,updated_at&limit=1`, { cache: 'no-store', headers }).catch(() => null),
        fetch(`${SUPABASE_URL}/rest/v1/retail_distributor_vault?user_mobile=eq.${encodeURIComponent(mob)}&select=dsr_counters_json,myteam_state_json,active_cycle_key,last_synced_at&limit=1`, { cache: 'no-store', headers }).catch(() => null),
        fetch(`${SUPABASE_URL}/rest/v1/myteam_cycle_closings?user_mobile=eq.${encodeURIComponent(mob)}&select=cycle_key,cycle_month,cycle_half,fy_label,fy_quarter,universal_target,team_allocated_target,final_achieved_amount,closing_date&order=closing_date.desc&limit=48`, { cache: 'no-store', headers }).catch(() => null)
      ]);

      let anythingChanged = false;

      if (diaryRes && diaryRes.ok) {
        const arr = await diaryRes.json();
        const row = Array.isArray(arr) && arr[0];
        if (row && row.entries) {
          let cloudEntries = typeof row.entries === 'string' ? JSON.parse(row.entries) : row.entries;
          if (Array.isArray(cloudEntries) && cloudEntries.length > 0) {
            const localEntries = getLocalDiaryEntries();
            const merged = localEntries.slice();
            let changed = false;

            cloudEntries.forEach(ce => {
              if (!ce || typeof ce !== 'object') return;
              const cMob = sanitize10DigitMobile(ce.mobile || '');
              const idx = merged.findIndex(le =>
                (ce.id && le.id && String(le.id) === String(ce.id)) ||
                (cMob && sanitize10DigitMobile(le.mobile || '') === cMob)
              );
              if (idx === -1) {
                merged.push(ce);
                changed = true;
              } else {
                const le = merged[idx];
                const combinedLogs = mergeActivityLogs(le.activity_log, ce.activity_log);
                if (combinedLogs.length !== (Array.isArray(le.activity_log) ? le.activity_log.length : 0)) {
                  le.activity_log = combinedLogs;
                  changed = true;
                }
                if (!(Number(le.target_amount) > 0) && Number(ce.target_amount) > 0) {
                  le.target_amount = Number(ce.target_amount);
                  le.target_start_date = ce.target_start_date || le.target_start_date || '';
                  le.target_end_date = ce.target_end_date || le.target_end_date || '';
                  le.target_dates_custom = Boolean(ce.target_dates_custom);
                  changed = true;
                }
                if (!(Number(le.achieved_amount) > 0) && Number(ce.achieved_amount) > 0) {
                  le.achieved_amount = Number(ce.achieved_amount);
                  changed = true;
                }
                if (!le.next_followup_date && ce.next_followup_date) {
                  le.next_followup_date = ce.next_followup_date;
                  changed = true;
                }
                if (!le.followup_done && ce.followup_done) {
                  le.followup_done = true;
                  changed = true;
                }
                if ((!le.name || le.name === 'किसान साथी') && ce.name) {
                  le.name = ce.name;
                  changed = true;
                }
                if (!le.need && ce.need) { le.need = ce.need; changed = true; }
                if (!le.team_status && ce.team_status) { le.team_status = ce.team_status; changed = true; }
                if (!le.custom_filter && ce.custom_filter) { le.custom_filter = ce.custom_filter; changed = true; }
              }
            });

            if (changed) {
              saveLocalDiaryEntries(merged, true);
              anythingChanged = true;
            }
          }
        }
      }

      if (retailRes && retailRes.ok) {
        const rvArr = await retailRes.json();
        const rvRow = Array.isArray(rvArr) && rvArr[0];
        if (rvRow) {
          const remoteRadar = rvRow.dsr_counters_json && rvRow.dsr_counters_json.radarTargets;
          if (remoteRadar && typeof remoteRadar === 'object') {
            const radarKey = getScopedDiaryKey('SMART_ETAILER_RADAR_TARGETS');
            let localRadar = null;
            try { localRadar = JSON.parse(localStorage.getItem(radarKey) || 'null'); } catch (_) { }
            if (!localRadar || !localRadar.updatedAt) {
              localStorage.setItem(radarKey, JSON.stringify(Object.assign({}, remoteRadar, { ownerMobile: mob })));
              anythingChanged = true;
            }
          }
          if (rvRow.myteam_state_json && typeof rvRow.myteam_state_json === 'object') {
            if (applyMyTeamCloudStateSnapshot(mob, rvRow.myteam_state_json)) {
              anythingChanged = true;
            }
          }
          if (rvRow.last_synced_at && !localStorage.getItem('AI_LAST_CLOUD_SYNC_DATE_' + mob)) {
            localStorage.setItem('AI_LAST_CLOUD_SYNC_DATE_' + mob, String(rvRow.last_synced_at).slice(0, 10));
          }
        }
      }

      if (closingsRes && closingsRes.ok) {
        const cArr = await closingsRes.json();
        if (Array.isArray(cArr) && cArr.length > 0) {
          let localClosings = [];
          try { localClosings = JSON.parse(localStorage.getItem('AI_FY_QUARTER_CLOSINGS_' + mob) || '[]'); } catch (_) { }
          if (!Array.isArray(localClosings)) localClosings = [];
          const byKey = new Map();
          cArr.forEach(r => { if (r && r.cycle_key) byKey.set(r.cycle_key, r); });
          localClosings.forEach(r => {
            if (r && r.cycle_key && !byKey.has(r.cycle_key)) byKey.set(r.cycle_key, r);
          });
          localStorage.setItem('AI_FY_QUARTER_CLOSINGS_' + mob, JSON.stringify(Array.from(byKey.values())));
          anythingChanged = true;
        }
      }

      if (anythingChanged) {
        try { renderEntryPageContactList(1); } catch (_) { }
        try { renderDiaryFollowups(); } catch (_) { }
        try { if (typeof renderTodoPlanner === 'function') renderTodoPlanner(); } catch (_) { }
        try { if (typeof renderCashflowSummary === 'function') renderCashflowSummary(); } catch (_) { }
        try { if (typeof renderGrowthProjection === 'function') renderGrowthProjection(); } catch (_) { }
        try { if (typeof renderAllocatedTargetsList === 'function' && isAllocatedTargetsListOpen) renderAllocatedTargetsList(); } catch (_) { }
      }
      updateCloudBackupStatusBanner();
      renderCycleAndQuarterSection();
    } catch (err) {
      console.warn('loadDiaryFromVaultAsync notice:', err);
    }
  }

  function renderCycleAndQuarterSection() {
    const el = document.getElementById('acCycleAndQuarterSection');
    if (!el) return;
    const mob = getUserMobile();
    const meta = getActiveNetsurfCycleMeta();
    let closings = [];
    try { closings = JSON.parse(localStorage.getItem('AI_FY_QUARTER_CLOSINGS_' + mob) || '[]'); } catch (_) { }
    if (!Array.isArray(closings)) closings = [];

    const qTotals = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    closings.forEach(c => {
      if (c && c.fy_label === meta.fyLabel && qTotals[c.fy_quarter] !== undefined) {
        qTotals[c.fy_quarter] += (Number(c.final_achieved_amount) || 0);
      }
    });
    const fyGrandTotal = qTotals.Q1 + qTotals.Q2 + qTotals.Q3 + qTotals.Q4;

    el.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
        <div>
          <h3 style="margin:0; font-size:1.0rem; font-weight:900; color:#0f172a; display:flex; align-items:center; gap:6px;">
            <span>📅</span> <span>15-दिन साइकिल क्लोज़िंग व ${meta.fyLabel} क्वार्टर रिपोर्ट</span>
          </h3>
          <div style="font-size:0.78rem; color:#334155; font-weight:800; margin-top:3px;">
            सक्रिय साइकिल: <strong style="color:#1d4ed8;">${meta.label}</strong> (${formatHindiTargetDate(meta.startDate)} ➔ ${formatHindiTargetDate(meta.endDate)})
          </div>
        </div>
        <button type="button" onclick="window.AarogyamETailer.closeCurrentCycleFinal('user')"
          style="background:#dc2626; color:#ffffff; border:none; border-radius:8px; padding:9px 14px; font-size:0.82rem; font-weight:900; cursor:pointer; box-shadow:0 2px 8px rgba(220,38,38,0.28);">
          ✅ Closing Final (साइकिल लॉक व रीसेट करें)
        </button>
      </div>

      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(110px, 1fr)); gap:8px; margin-bottom:8px;">
        <div style="background:#f8fafc; border:1.5px solid ${meta.fyQuarter === 'Q1' ? '#2563eb' : '#cbd5e1'}; border-radius:8px; padding:8px; text-align:center;">
          <div style="font-size:0.70rem; font-weight:800; color:#475569;">Q1 (Apr–Jun)</div>
          <div style="font-size:0.95rem; font-weight:900; color:#0f172a;">₹${qTotals.Q1.toLocaleString('hi-IN')}</div>
        </div>
        <div style="background:#f8fafc; border:1.5px solid ${meta.fyQuarter === 'Q2' ? '#2563eb' : '#cbd5e1'}; border-radius:8px; padding:8px; text-align:center;">
          <div style="font-size:0.70rem; font-weight:800; color:#475569;">Q2 (Jul–Sep)</div>
          <div style="font-size:0.95rem; font-weight:900; color:#0f172a;">₹${qTotals.Q2.toLocaleString('hi-IN')}</div>
        </div>
        <div style="background:#f8fafc; border:1.5px solid ${meta.fyQuarter === 'Q3' ? '#2563eb' : '#cbd5e1'}; border-radius:8px; padding:8px; text-align:center;">
          <div style="font-size:0.70rem; font-weight:800; color:#475569;">Q3 (Oct–Dec)</div>
          <div style="font-size:0.95rem; font-weight:900; color:#0f172a;">₹${qTotals.Q3.toLocaleString('hi-IN')}</div>
        </div>
        <div style="background:#f8fafc; border:1.5px solid ${meta.fyQuarter === 'Q4' ? '#2563eb' : '#cbd5e1'}; border-radius:8px; padding:8px; text-align:center;">
          <div style="font-size:0.70rem; font-weight:800; color:#475569;">Q4 (Jan–Mar)</div>
          <div style="font-size:0.95rem; font-weight:900; color:#0f172a;">₹${qTotals.Q4.toLocaleString('hi-IN')}</div>
        </div>
      </div>
      <div style="font-size:0.76rem; color:#065f46; background:#ecfdf5; border:1px solid #86efac; border-radius:7px; padding:6px 10px; font-weight:800; display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px;">
        <span>🏆 ${meta.fyLabel} कुल क्लोज़ अचीवमेंट: <strong>₹${fyGrandTotal.toLocaleString('hi-IN')}</strong></span>
        <span>(क्लोज़िंग करने पर केवल अचीव डेटा सेव रहेगा और अगला साइकिल फ्रेश शुरू होगा)</span>
      </div>
    `;
  }

  async function closeCurrentCycleFinal(closedBy, skipPrompt) {
    const mob = getUserMobile();
    if (!mob || mob.length !== 10) {
      if (typeof showToast === 'function') showToast('⚠️ कृपया पहले मोबाइल नंबर से लॉगिन करें!', 'warning');
      return false;
    }
    const meta = getActiveNetsurfCycleMeta();
    const entries = getLocalDiaryEntries();
    const radar = getRadarTargets();
    const cleanNum = (v) => Number(String(v || '').replace(/[^0-9.]/g, '')) || 0;
    const allocatedSum = entries.reduce((acc, e) => acc + (Number(e.target_amount) || 0), 0);
    const contactAch = entries.reduce((acc, e) => acc + (Number(e.achieved_amount) || 0), 0);
    const autoAch = entries.filter(e => e.type === 'autoship' || e.is_autoship).reduce((acc, e) => acc + (Number(e.target_amount || e.achieved_amount || 0)), 0);
    const totalAchieved = cleanNum(radar.salesAchieved) + contactAch + autoAch;

    if (!skipPrompt) {
      const ok = confirm(`क्या आप वाकई "${meta.label}" की Closing Final करना चाहते हैं?\n\n• पक्का कुल अचीवमेंट: ₹${totalAchieved.toLocaleString('hi-IN')}\n• यह आँकड़ा ${meta.fyLabel} (${meta.fyQuarter}) में स्थायी सेव हो जाएगा।\n• अगले साइकिल में केवल अचीवमेंट (₹0) खाली होगा — आपके व टीम के तय टारगेट सुरक्षित रहेंगे (अनफ़्रीज़ रहेंगे ताकि आप कभी भी बदल सकें)।`);
      if (!ok) return false;
    }

    let totalCalls = 0, totalWa = 0, totalSms = 0, khataDue = 0;
    const memberTargetsSummary = [];
    entries.forEach(e => {
      const logs = Array.isArray(e.activity_log) ? e.activity_log : [];
      let eCalls = 0, eWa = 0;
      logs.forEach(l => {
        if (l.type === 'call') { totalCalls++; eCalls++; }
        else if (l.type === 'whatsapp') { totalWa++; eWa++; }
        else if (l.type === 'sms') totalSms++;
      });
      khataDue += (Number(e.due_amount) || 0);
      if ((Number(e.target_amount) || 0) > 0 || (Number(e.achieved_amount) || 0) > 0) {
        memberTargetsSummary.push({
          name: e.name || '',
          mobile: sanitize10DigitMobile(e.mobile || ''),
          type: e.type || 'customer',
          target_amount: Number(e.target_amount) || 0,
          achieved_amount: Number(e.achieved_amount) || 0,
          calls: eCalls,
          wa: eWa
        });
      }
    });

    const consumerTarget = entries.filter(e => e.type === 'customer' || e.type === 'autoship' || e.is_autoship).reduce((acc, e) => acc + (Number(e.target_amount) || 0), 0);
    const autoshipCount = entries.filter(e => e.type === 'autoship' || e.is_autoship).length;
    const closingRow = {
      user_mobile: mob,
      distributor_name: getUserDisplayName() || '',
      profile_id: (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(getAppUserProfileId() || ''))) ? getAppUserProfileId() : null,
      share_id: getAppUserShareId() || '',
      sponsor_share_id: localStorage.getItem('aim_last_sponsor_id') || localStorage.getItem('AOI_REFERRER_ID') || '',
      cycle_key: meta.cycleKey,
      cycle_month: meta.cycleMonth,
      cycle_half: meta.cycleHalf,
      fy_label: meta.fyLabel,
      fy_quarter: meta.fyQuarter,
      target_start_date: meta.startDate || null,
      target_end_date: meta.endDate || null,
      closing_date: new Date().toISOString(),
      universal_target: cleanNum(radar.salesTarget),
      team_allocated_target: allocatedSum,
      final_achieved_amount: totalAchieved,
      consumer_target: consumerTarget,
      autoship_count: autoshipCount,
      khata_due_total: khataDue,
      khata_collected: 0,
      total_calls: totalCalls,
      total_whatsapp: totalWa,
      total_sms: totalSms,
      total_contacts: entries.length,
      member_targets_json: memberTargetsSummary,
      closed_by: closedBy || 'user',
      updated_at: new Date().toISOString()
    };

    try {
      if (typeof SUPABASE_URL !== 'undefined') {
        await fetch(`${SUPABASE_URL}/rest/v1/myteam_cycle_closings?on_conflict=user_mobile,cycle_key`, {
          method: 'POST',
          headers: {
            'apikey': SUPABASE_KEY,
            'Authorization': 'Bearer ' + SUPABASE_KEY,
            'Content-Type': 'application/json',
            'Prefer': 'resolution=merge-duplicates'
          },
          body: JSON.stringify(closingRow)
        });
      }
    } catch (_) { }

    // Update local FY Quarter archive cache
    let localClosings = [];
    try { localClosings = JSON.parse(localStorage.getItem('AI_FY_QUARTER_CLOSINGS_' + mob) || '[]'); } catch (_) { }
    if (!Array.isArray(localClosings)) localClosings = [];
    const exIdx = localClosings.findIndex(x => x.cycle_key === closingRow.cycle_key);
    if (exIdx >= 0) localClosings[exIdx] = closingRow;
    else localClosings.unshift(closingRow);
    localStorage.setItem('AI_FY_QUARTER_CLOSINGS_' + mob, JSON.stringify(localClosings));

    // Carry forward Targets (NEVER wiped; remain editable/unfrozen) while resetting ONLY Achieved = 0 for new cycle!
    const resetEntries = entries.map(e => Object.assign({}, e, {
      target_amount: Number(e.target_amount) || 0,
      achieved_amount: 0,
      followup_done: false,
      target_dates_custom: false,
      target_start_date: '',
      target_end_date: ''
    }));
    const resetRadar = Object.assign({}, radar, {
      salesAchieved: 0,
      retailAchieved: 0,
      startDate: '',
      endDate: '',
      updatedAt: new Date().toISOString()
    });
    localStorage.setItem(getScopedDiaryKey('SMART_ETAILER_RADAR_TARGETS'), JSON.stringify(resetRadar));
    saveLocalDiaryEntries(resetEntries, true);
    await manualCloudBackupNow(true);
    renderCycleAndQuarterSection();
    if (typeof showToast === 'function') {
      showToast(`🎉 ${meta.cycleKey} क्लोज़िंग फ़ाइनल (${meta.fyLabel} • ${meta.fyQuarter}) सेव हुई! अचीवमेंट 0 हुआ और टारगेट अगले साइकिल में एडिटेबल सुरक्षित हैं।`, 'success');
    }
    return true;
  }

  // -------------------------------------------------------------
  // MASTER DIARY API & MANAS RULE XXIX PIPELINE
  // -------------------------------------------------------------

  function calculateDiaryPoints() {
    const entries = getLocalDiaryEntries();
    let pts = 0;
    entries.forEach(e => {
      if (e.type === 'customer') pts += 10;
      else if (e.type === 'autoship') pts += 20;
      else pts += 15;
      if (e.followup_done) pts += 5;
      if (e.activity_log && Array.isArray(e.activity_log)) {
        pts += (e.activity_log.length * 5);
      }
    });
    // Add today's action counts
    const todayKey = new Date().toISOString().split('T')[0];
    try {
      let counts = JSON.parse(localStorage.getItem(getScopedDiaryKey('AI_DIARY_TODAY_COUNTS')) || '{}');
      if (counts.date === todayKey) {
        pts += (Number(counts.wa || 0) * 5) + (Number(counts.sms || 0) * 5) + (Number(counts.call || 0) * 10);
      }
    } catch (_) { }
    return pts;
  }

  function getLocalMissionGoals() {
    const def = { cycleTarget: 819250, dailyCall: 10, dailyWa: 20, dailySms: 5, dailyEntry: 2 };
    try {
      const saved = JSON.parse(localStorage.getItem(getScopedDiaryKey('AI_LOCAL_MISSION_GOALS')) || 'null');
      if (saved && typeof saved === 'object') {
        return {
          cycleTarget: Math.max(1000, Number(saved.cycleTarget) || 819250),
          dailyCall: Math.max(1, Number(saved.dailyCall) || 10),
          dailyWa: Math.max(1, Number(saved.dailyWa) || 20),
          dailySms: Math.max(1, Number(saved.dailySms) || 5),
          dailyEntry: Math.max(1, Number(saved.dailyEntry) || 2)
        };
      }
    } catch (_) { }
    return def;
  }

  function loadLocalDailyActivityLog() {
    const key = getScopedDiaryKey('AI_LOCAL_DAILY_ACTIVITY_LOG');
    try {
      const raw = JSON.parse(localStorage.getItem(key) || '{}');
      return (raw && typeof raw === 'object') ? raw : {};
    } catch (_) { return {}; }
  }

  function saveLocalDailyActivityLog(logObj) {
    try {
      localStorage.setItem(getScopedDiaryKey('AI_LOCAL_DAILY_ACTIVITY_LOG'), JSON.stringify(logObj || {}));
    } catch (_) { }
  }

  function recordLocalActivityForDate(dateIso, kind, delta) {
    const dk = dateIso || getTodayIsoDateLocal();
    const log = loadLocalDailyActivityLog();
    if (!log[dk] || typeof log[dk] !== 'object') {
      log[dk] = { call: 0, wa: 0, sms: 0, entry: 0, biz: 0 };
    }
    if (kind === 'biz') {
      log[dk].biz = Math.max(0, (Number(log[dk].biz) || 0) + (Number(delta) || 0));
    } else if (['call', 'wa', 'sms', 'entry'].includes(kind)) {
      log[dk][kind] = Math.max(0, (Number(log[dk][kind]) || 0) + (Number(delta) || 1));
    }
    saveLocalDailyActivityLog(log);
    return log[dk];
  }

  function incrementTodayActionCount(actionType) {
    try {
      const todayKey = getTodayIsoDateLocal();
      const countKey = getScopedDiaryKey('AI_DIARY_TODAY_COUNTS');
      let counts = JSON.parse(localStorage.getItem(countKey) || '{}');
      if (counts.date !== todayKey) {
        counts = { date: todayKey, wa: 0, sms: 0, call: 0 };
      }
      if (actionType === 'wa') counts.wa = (counts.wa || 0) + 1;
      else if (actionType === 'sms') counts.sms = (counts.sms || 0) + 1;
      else if (actionType === 'call') counts.call = (counts.call || 0) + 1;
      localStorage.setItem(countKey, JSON.stringify(counts));
      recordLocalActivityForDate(todayKey, actionType, 1);
      calculateDiaryPoints();
      updateDiaryHeroLevel();
      if (typeof renderTodoPlanner === 'function') renderTodoPlanner();
      if (typeof renderGrowthProjection === 'function') renderGrowthProjection();
    } catch (_) { }
  }

  function updateDiaryHeroLevel() {
    const pts = calculateDiaryPoints();
    try { localStorage.setItem(getScopedDiaryKey('AI_DIARY_USER_POINTS'), String(pts)); } catch (_) { }
    const entries = getLocalDiaryEntries();
    const count = entries.length;

    const bar = document.getElementById('diaryHeroProgressBar');
    const rankEl = document.getElementById('diaryHeroRankBadge');
    const hintEl = document.getElementById('diaryHeroNextRankHint');
    const badgeEl = document.getElementById('diaryQuotaCounterBadge');

    let currentLvl = (typeof EIGHT_LEVELS_META !== 'undefined' && Array.isArray(EIGHT_LEVELS_META))
      ? (EIGHT_LEVELS_META.find(x => pts >= x.min && pts <= x.max) || EIGHT_LEVELS_META[0])
      : { lvl: 1, name: 'शुरुआत', icon: '🥉', min: 0, max: 50 };
    let nextLvl = (typeof EIGHT_LEVELS_META !== 'undefined' && Array.isArray(EIGHT_LEVELS_META))
      ? EIGHT_LEVELS_META.find(x => x.lvl === currentLvl.lvl + 1)
      : null;

    if (rankEl) rankEl.textContent = (currentLvl.icon || '🥉') + ' लेवल ' + currentLvl.lvl + ': ' + currentLvl.name;
    if (bar) {
      let pct = nextLvl ? Math.min(100, Math.round(((pts - currentLvl.min) / (nextLvl.min - currentLvl.min)) * 100)) : 100;
      bar.style.width = Math.max(12, pct) + '%';
    }
    if (hintEl) {
      let nextPts = nextLvl ? Math.max(0, nextLvl.min - pts) : 0;
      hintEl.textContent = nextLvl ? ('🎯 अगले लेवल (' + nextLvl.name + ') हेतु ' + nextPts + ' अंक शेष!') : '🎉 सर्वोच्च राष्ट्रीय क्लब स्तर पर हैं!';
    }
    if (badgeEl) {
      const limit = Number(diaryGlobalConfig && diaryGlobalConfig.free_limit) || 50;
      badgeEl.textContent = '⚡ ' + count + '/' + limit + ' प्रविष्टियां';
      badgeEl.style.color = count >= limit ? '#f87171' : '#38bdf8';
    }
  }

  currentEntityType = 'customer';
  currentTeamStatus = 'prospect';
  currentNeedCategory = 'crop_doctor';
  let currentDiarySubItemId = 'ns_agri_stimrich';
  let currentDiarySubItemTitle = '🌱 स्टीमरिच (Biofit Stimrich)';

  function setEntityType(type) {
    currentEntityType = type || 'customer';

    const btnCust = document.getElementById('btnEntityCustomer');
    const btnTeam = document.getElementById('btnEntityTeam');
    const btnAuto = document.getElementById('btnEntityAutoship');
    const teamWrap = document.getElementById('diaryTeamStatusWrap');
    const kisanWrap = document.getElementById('diaryKisanCropWrap');
    const autoWrap = document.getElementById('diaryAutoshipDetailsWrap');

    [btnCust, btnTeam, btnAuto].forEach(b => {
      if (b) {
        b.classList.remove('active');
        b.style.setProperty('background', '#ffffff', 'important');
        b.style.setProperty('color', '#0f172a', 'important');
        b.style.setProperty('border', '2px solid #000000', 'important');
      }
    });

    if (currentEntityType === 'team') {
      if (btnTeam) {
        btnTeam.classList.add('active');
        btnTeam.style.setProperty('background', '#0052cc', 'important');
        btnTeam.style.setProperty('color', '#ffffff', 'important');
        btnTeam.style.setProperty('border', '2px solid #0052cc', 'important');
      }
      if (teamWrap) teamWrap.style.display = 'block';
      if (kisanWrap) kisanWrap.style.display = 'none';
      if (autoWrap) autoWrap.style.display = 'none';
    } else if (currentEntityType === 'autoship') {
      if (btnAuto) {
        btnAuto.classList.add('active');
        btnAuto.style.setProperty('background', '#0052cc', 'important');
        btnAuto.style.setProperty('color', '#ffffff', 'important');
        btnAuto.style.setProperty('border', '2px solid #0052cc', 'important');
      }
      if (teamWrap) teamWrap.style.display = 'none';
      if (kisanWrap) kisanWrap.style.display = 'none';
      if (autoWrap) autoWrap.style.display = 'block';
    } else {
      if (btnCust) {
        btnCust.classList.add('active');
        btnCust.style.setProperty('background', '#0052cc', 'important');
        btnCust.style.setProperty('color', '#ffffff', 'important');
        btnCust.style.setProperty('border', '2px solid #0052cc', 'important');
      }
      if (teamWrap) teamWrap.style.display = 'none';
      if (kisanWrap) kisanWrap.style.display = 'block';
      if (autoWrap) autoWrap.style.display = 'none';
    }
  }

  function setTeamStatus(st) {
    currentTeamStatus = st || 'prospect';

    document.querySelectorAll('#diaryTeamStatusWrap .status-pill-btn').forEach(btn => {
      if (btn.getAttribute('data-status') === currentTeamStatus) {
        btn.classList.add('active');
        btn.style.setProperty('background', '#0052cc', 'important');
        btn.style.setProperty('color', '#ffffff', 'important');
        btn.style.setProperty('border', '2px solid #0052cc', 'important');
      } else {
        btn.classList.remove('active');
        btn.style.setProperty('background', '#ffffff', 'important');
        btn.style.setProperty('color', '#0f172a', 'important');
        btn.style.setProperty('border', '1.5px solid #000000', 'important');
      }
    });
  }

  function handleDiaryMainSubjectChange(subj) {
    currentNeedCategory = subj || 'crop_doctor';
    const mainSelect = document.getElementById('diaryMainSubjectSelect');
    if (mainSelect && mainSelect.value !== currentNeedCategory) mainSelect.value = currentNeedCategory;
    populateDiarySubItemDropdown(currentNeedCategory);
  }

  function populateDiarySubItemDropdown(subj) {
    const subSelect = document.getElementById('diarySubItemSelect');
    if (!subSelect) return;
    const items = hubCatalogData[subj] || hubCatalogData['crop_doctor'] || [];
    subSelect.innerHTML = items.map(item => `
      <option value="${item.id}">${item.title || item.name || item.id}</option>
    `).join('');
    if (items.length > 0) {
      currentDiarySubItemId = items[0].id;
      currentDiarySubItemTitle = items[0].title || items[0].name || '';
      subSelect.value = items[0].id;
    }
  }

  function handleDiarySubItemChange(itemId) {
    currentDiarySubItemId = itemId;
    const items = hubCatalogData[currentNeedCategory] || [];
    const item = items.find(i => i.id === itemId);
    if (item) {
      currentDiarySubItemTitle = item.title || item.name || '';
    }
  }

  function setNeedCategory(need) {
    const needMap = {
      'कृषि व फसल रोग': 'crop_doctor',
      'कृषि / फसल रोग': 'crop_doctor',
      'पशुपालन व दूध वृद्धि': 'pashupalan',
      'पशुपालन / डेयरी': 'pashupalan',
      'स्वास्थ्य व पोषण': 'health_wellness',
      'महिला सौंदर्य व स्किनकेयर': 'beauty_care',
      'सौंदर्य / स्किनकेयर': 'beauty_care',
      'सभी जैविक उत्पाद': 'all_products',
      'डायरेक्ट बिज़नेस प्लान': 'company_plan',
      'नेट्सर्फ़ बिज़नेस': 'company_plan',
      'आपकी कंपनी बिज़नेस': 'company_plan',
      'कंपनी बिज़नेस प्लान': 'company_plan',
      'आरोग्यम टीम लीडर': 'aarogyam_team',
      'आरोग्यम टीम': 'aarogyam_team'
    };
    currentNeedCategory = needMap[need] || need || 'crop_doctor';

    document.querySelectorAll('#diaryNeedPillsWrap .status-pill-btn').forEach(btn => {
      const bNeed = btn.getAttribute('data-need');
      if (bNeed === need || needMap[bNeed] === currentNeedCategory) {
        btn.classList.add('active');
        btn.style.setProperty('background', '#0052cc', 'important');
        btn.style.setProperty('color', '#ffffff', 'important');
        btn.style.setProperty('border', '2px solid #0052cc', 'important');
      } else {
        btn.classList.remove('active');
        btn.style.setProperty('background', '#ffffff', 'important');
        btn.style.setProperty('color', '#0f172a', 'important');
        btn.style.setProperty('border', '1.5px solid #000000', 'important');
      }
    });
  }

  async function handleDiaryFormSubmit(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();

    const nameInput = document.getElementById('diaryInputName');
    const mobInput = document.getElementById('diaryInputMobile');
    const placeInput = document.getElementById('diaryInputPlace');

    const name = (nameInput && nameInput.value ? nameInput.value : '').trim();
    const mobile = sanitize10DigitMobile(mobInput && mobInput.value ? mobInput.value : '');
    const place = (placeInput && placeInput.value ? placeInput.value : '').trim();

    if (!name || mobile.length !== 10) {
      if (typeof alert === 'function') alert('कृपया व्यक्ति का पूरा नाम और 10 अंकों का मान्य मोबाइल नंबर दर्ज करें!');
      if (mobInput) mobInput.focus();
      return;
    }

    // MANAS XXIX: 3-Way Verification on Input
    try {
      let isExisting = false;
      let existingLabel = '';
      const refs = JSON.parse(localStorage.getItem('AI_DIRECT_REFERRALS_CACHE') || '[]');
      const inRefs = refs.find(r => sanitize10DigitMobile(r.mobile || r.phone) === mobile);
      if (inRefs) {
        isExisting = true;
        existingLabel = 'डायरेक्ट टीम साथी (' + (inRefs.full_name || inRefs.name) + ')';
      }
      if (!isExisting) {
        const kb = getKbEntries();
        const inKb = kb.find(k => sanitize10DigitMobile(k.customer_mobile) === mobile);
        if (inKb) {
          isExisting = true;
          existingLabel = 'बहीखाता पार्टी (' + (inKb.customer_name) + ')';
        }
      }
      if (!isExisting) {
        const diary = getLocalDiaryEntries();
        const inDiary = diary.find(d => sanitize10DigitMobile(d.mobile) === mobile);
        if (inDiary) {
          isExisting = true;
          existingLabel = 'डायरी संपर्क (' + inDiary.name + ')';
        }
      }
      if (isExisting) {
        showToast('ℹ️ यह नंबर पहले से ' + existingLabel + ' के रूप में दर्ज है, विवरण अपडेट किया जा रहा है!', 'info');
      }
    } catch (_) { }

    const myMob = getUserMobile();
    const myShareId = getAppUserShareId();
    const myProfileId = getAppUserProfileId();

    const finalType = currentEntityType || 'customer';
    const finalTeamStatus = finalType === 'team' ? (currentTeamStatus || 'prospect') : null;
    const finalNeed = currentNeedCategory || 'crop_doctor';
    const subItemId = currentDiarySubItemId || '';
    const subItems = (typeof hubCatalogData !== 'undefined' && hubCatalogData[finalNeed]) ? hubCatalogData[finalNeed] : [];
    const foundSub = subItems.find(i => i.id === subItemId) || subItems[0] || {};
    const netsurfIdVal = (document.getElementById('diaryInputNetsurfId')?.value || '').trim();
    const customFilterVal = (document.getElementById('diaryEntryCustomFilter')?.value || '').trim();
    const retailTargetInputEl = document.getElementById('diaryConsumerRetailTarget');
    const retailTargetEntered = Math.max(0, Number(String(retailTargetInputEl?.value || '').replace(/[^0-9.]/g, '')) || 0);

    // 1. Get entries and check if already exists to prevent duplicate entries
    const entries = getLocalDiaryEntries();
    const existingIdx = entries.findIndex(x => sanitize10DigitMobile(x.mobile) === mobile);
    const isUpdate = (existingIdx !== -1);
    const resolvedTargetAmount = retailTargetEntered > 0
      ? retailTargetEntered
      : (isUpdate ? (Number(entries[existingIdx]?.target_amount) || 0) : 0);

    const teamAiId = (finalType === 'team')
      ? ((isUpdate && entries[existingIdx]?.aarogyam_id) || ('AI' + mobile.slice(-6)))
      : '';

    const newEntry = {
      id: (isUpdate && entries[existingIdx]?.id) ? entries[existingIdx].id : ('entry_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
      name: name,
      mobile: mobile,
      place: place || 'स्थानीय',
      type: finalType,
      team_status: finalTeamStatus,
      aarogyam_id: teamAiId,
      aiid: teamAiId,
      netsurf_id: netsurfIdVal,
      need: finalNeed,
      target_amount: resolvedTargetAmount,
      target_category: finalType === 'team' ? 'team_prospect' : 'consumer_retail',
      custom_filter: customFilterVal || (finalType === 'team' ? (netsurfIdVal ? 'company' : 'aarogyam_active') : ''),
      sub_item_id: subItemId,
      sub_item_title: foundSub.title || currentDiarySubItemTitle || '',
      is_autoship: finalType === 'autoship',
      distributor_mobile: myMob,
      referred_by: myShareId,
      created_at: (isUpdate && entries[existingIdx]?.created_at) ? entries[existingIdx].created_at : new Date().toISOString(),
      followup_done: false
    };

    // Unhide if previously hidden (mobile-scoped)
    try {
      const hiddenKey = getScopedDiaryKey('AI_HIDDEN_CONTACTS');
      let hidden = JSON.parse(localStorage.getItem(hiddenKey) || '[]');
      if (hidden.includes(mobile)) {
        hidden = hidden.filter(m => m !== mobile);
        localStorage.setItem(hiddenKey, JSON.stringify(hidden));
        markMyTeamCloudDirty();
      }
    } catch (_) { }

    // Save to Local Diary (Zero duplicates: update existing row or unshift new)
    if (isUpdate) {
      const updated = Object.assign({}, entries[existingIdx], newEntry);
      entries.splice(existingIdx, 1);
      entries.unshift(updated);
      if (typeof showToast === 'function') {
        showToast('🔄 ' + name + ' का विवरण अपडेट हुआ और डायरी में सबसे ऊपर लाया गया!', 'success');
      }
    } else {
      entries.unshift(newEntry);
      if (typeof showToast === 'function') {
        showToast('✅ ' + name + ' सफलतापूर्वक डायरी में सुरक्षित हुए!', 'success');
      }
    }
    saveLocalDiaryEntries(entries);

    // 2. Push Worldwide Live to Supabase surveys & phonebook (MANAS Rule XXIX)
    try {
      const isUuid = (str) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(str || ''));
      let validProfileId = (myProfileId && isUuid(myProfileId)) ? myProfileId : null;
      if (!validProfileId && myMob === '7974422572') {
        validProfileId = '52ef705c-bb45-4137-bee4-a3f8df73b676';
      } else if (!validProfileId && myMob === '7049294111') {
        validProfileId = '8be4dbb6-2078-4ddd-955c-bc2e557557c7';
      }
      if (myMob !== '7974422572' && validProfileId === '52ef705c-bb45-4137-bee4-a3f8df73b676') {
        validProfileId = null;
      }

      const occupationLabel = currentEntityType === 'team'
        ? (currentTeamStatus === 'joined' ? 'टीम साथी (Joined)' : 'टीम साथी (Prospect)')
        : (currentEntityType === 'autoship' ? 'ऑटो कंज्यूमर (AC) (6-Month)' : 'किसान / ग्राहक');

      const cropNameVal = (currentEntityType !== 'team' && document.getElementById('diaryCropName')) ? document.getElementById('diaryCropName').value.trim() : '';
      const cropProblemVal = (currentEntityType !== 'team' && document.getElementById('diaryCropProblem')) ? document.getElementById('diaryCropProblem').value : '';
      const netsurfIdVal = (currentEntityType === 'team' && document.getElementById('diaryInputNetsurfId')) ? document.getElementById('diaryInputNetsurfId').value.trim() : '';

      const surveyPayload = {
        profile_id: validProfileId,
        name: name,
        mobile: mobile,
        occupation: occupationLabel,
        state: place || 'मध्य प्रदेश',
        district: place || 'स्थानीय',
        village: place || 'स्थानीय',
        selected_categories: [currentNeedCategory || 'crop_doctor', currentEntityType],
        category_answers: {
          source: 'smart_diary',
          created_by_mobile: myMob,
          distributor_mobile: myMob,
          referred_by: myShareId,
          entity_type: currentEntityType,
          team_status: currentEntityType === 'team' ? currentTeamStatus : null,
          need: currentNeedCategory,
          crop_name: cropNameVal,
          crop_problem: cropProblemVal,
          netsurf_id: netsurfIdVal,
          retail_target: finalType !== 'team' ? resolvedTargetAmount : 0,
          timestamp: new Date().toISOString()
        }
      };

      if (retailTargetInputEl) retailTargetInputEl.value = '';
      if (finalType !== 'team' && retailTargetEntered > 0 && window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.syncOwnTargetToCloud === 'function') {
        setTimeout(() => { window.AarogyamTeamNetwork.syncOwnTargetToCloud(getRadarTargets(), false).catch(() => { }); }, 350);
      }

      // Method 1: SDK client insert
      if (window.supabase && typeof window.supabase.createClient === 'function') {
        try {
          const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
          client.from('surveys').upsert([surveyPayload], { onConflict: 'mobile' }).then(({ error }) => {
            if (!error) console.log('✅ Entry upserted live to Supabase surveys (SDK)');
            else console.warn('Supabase SDK upsert notice:', error.message);
          }).catch(() => { });
        } catch (_) { }
      }

      // Method 2: Guaranteed Direct REST API insert or patch (Worldwide Fallback)
      if (typeof fetch === 'function') {
        const checkUrl = `https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/surveys?mobile=eq.${mobile}&category_answers->>created_by_mobile=eq.${myMob}&select=id&limit=1`;
        fetch(checkUrl, {
          headers: {
            'apikey': SUPABASE_KEY,
            'Authorization': 'Bearer ' + SUPABASE_KEY
          }
        }).then(r => r.json()).then(matches => {
          if (Array.isArray(matches) && matches.length > 0 && matches[0].id) {
            fetch(`https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/surveys?id=eq.${matches[0].id}`, {
              method: 'PATCH',
              headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': 'Bearer ' + SUPABASE_KEY,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify(surveyPayload)
            }).then(() => console.log('✅ Entry updated live in Supabase surveys!'));
          } else {
            fetch('https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/surveys', {
              method: 'POST',
              headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': 'Bearer ' + SUPABASE_KEY,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal'
              },
              body: JSON.stringify(surveyPayload)
            }).then(() => console.log('✅ Entry inserted live in Supabase surveys!'));
          }
        }).catch(() => {
          fetch('https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/surveys', {
            method: 'POST',
            headers: {
              'apikey': SUPABASE_KEY,
              'Authorization': 'Bearer ' + SUPABASE_KEY,
              'Content-Type': 'application/json',
              'Prefer': 'return=minimal'
            },
            body: JSON.stringify(surveyPayload)
          }).catch(() => { });
        });

        fetch('https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/phonebook', {
          method: 'POST',
          headers: {
            'apikey': SUPABASE_KEY,
            'Authorization': 'Bearer ' + SUPABASE_KEY,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            name: name,
            mobile: mobile,
            place: place || 'स्थानीय',
            source: 'smart_diary'
          })
        }).catch(() => { });
      }
    } catch (_) { }

    if (!isUpdate && typeof showToast === 'function') {
      showToast(`🎉 ${name} जी की एंट्री सुरक्षित हुई व क्लाउड सिंक लाइव!`, 'success');
    }

    // Reset Form inputs
    if (nameInput) nameInput.value = '';
    if (mobInput) mobInput.value = '';
    if (placeInput) placeInput.value = '';

    // Re-render Contact Lists on Entry page, Follow-up & To-Do Planner
    renderEntryPageContactList(1);
    renderDiaryFollowups();
    if (typeof renderTodoPlanner === 'function') renderTodoPlanner();
    if (typeof updateDiaryHeroLevel === 'function') updateDiaryHeroLevel();
    if (typeof updateHubQueueProgressUI === 'function') updateHubQueueProgressUI();
    if (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.syncOwnTargetToCloud === 'function') {
      window.AarogyamTeamNetwork.syncOwnTargetToCloud(getRadarTargets(), false).catch(() => { });
    }

    if (window.AarogyamTeamSecurity && typeof window.AarogyamTeamSecurity.checkFirstTimeOptInPrompt === 'function') {
      setTimeout(() => {
        window.AarogyamTeamSecurity.checkFirstTimeOptInPrompt();
      }, 500);
    }
  }

  function deleteDiaryEntry(id) {
    if (!confirm('क्या आप वाकई इस संपर्क को हटाना चाहते हैं?')) return;
    let entries = getLocalDiaryEntries();
    entries = entries.filter(e => e.id !== id && e.mobile !== id);
    saveLocalDiaryEntries(entries);
    renderEntryPageContactList(entryPageCurrentPage, entryPageSearchQuery);
    renderDiaryFollowups();
    showToast('🗑️ संपर्क डायरी से हटा दिया गया!', 'info');
  }

  function renderDiaryLedger() {
    const listEl = document.getElementById('diaryLedgerCardsList');
    const mContacts = document.getElementById('ledgerMetricContacts');
    const mFollowups = document.getElementById('ledgerMetricFollowups');
    const mDues = document.getElementById('ledgerMetricPendingDues');
    if (!listEl) return;

    const entries = getLocalDiaryEntries();
    let totalDues = 0;
    let pendingFollowups = 0;

    entries.forEach(e => {
      if (Number(e.due_amount) > 0) totalDues += Number(e.due_amount);
      if (!e.followup_done) pendingFollowups += 1;
    });

    if (mContacts) mContacts.textContent = entries.length;
    if (mFollowups) mFollowups.textContent = pendingFollowups;
    if (mDues) mDues.textContent = '₹' + totalDues.toLocaleString('hi-IN');

    const searchQ = (document.getElementById('ledgerSearchInput')?.value || '').toLowerCase().trim();

    const filtered = entries.filter(e => {
      if (currentLedgerFilter === 'customer' && e.type !== 'customer') return false;
      if (currentLedgerFilter === 'team' && e.type !== 'team') return false;
      if (currentLedgerFilter === 'dues' && Number(e.due_amount) <= 0) return false;

      if (searchQ) {
        const str = `${e.name} ${e.mobile} ${e.place} ${e.need}`.toLowerCase();
        return str.includes(searchQ);
      }
      return true;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div style="text-align:center; padding:24px 14px; background:#ffffff; border-radius:12px; border:1px dashed #cbd5e1; color:#64748b;">
          <div style="font-size:2rem; margin-bottom:8px;">📖</div>
          <div style="font-weight:700; color:#0f172a; font-size:0.95rem;">कोई प्रविष्टि नहीं मिली</div>
          <p style="font-size:0.75rem; margin:4px 0 14px 0;">'✍️ Team Entry' से नई प्रविष्टि जोड़ें।</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered.map(e => {
      const isTeam = e.type === 'team';
      return `
        <div style="background:#ffffff; border:1.5px solid #cbd5e1; border-radius:10px; padding:12px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div>
            <strong style="color:#0f172a; font-size:0.96rem; display:block;">${e.name}</strong>
            <span style="font-size:0.76rem; color:#64748b; font-weight:600;">📱 ${e.mobile} • 📍 ${e.place || 'स्थानीय'} • ${isTeam ? '🤝 टीम' : '🌾 किसान'}</span>
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" onclick="window.AarogyamETailer.directFillToKhataForm('${e.mobile}')" style="background:#fef2f2; color:#dc2626; border:1px solid #fecaca; padding:5px 10px; border-radius:6px; font-size:0.75rem; font-weight:800; cursor:pointer;">
              📕 खाता
            </button>
            <button type="button" onclick="window.AarogyamETailer.deleteDiaryEntry('${e.id}')" style="background:#f8fafc; color:#64748b; border:1px solid #cbd5e1; padding:5px 10px; border-radius:6px; font-size:0.75rem; font-weight:800; cursor:pointer;">
              🗑️ हटाएं
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  function setLedgerFilter(f) {
    currentLedgerFilter = f || 'all';
    renderDiaryLedger();
  }

  function filterLedgerEntries(q) {
    renderDiaryLedger();
  }

  let currentFollowupFilter = 'all';
  let followupMultiFilter = {
    category: 'all',
    categories: ['all'],
    subject: 'all',
    status: 'all'
  };


  // -------------------------------------------------------------
  // CUSTOM USER FILTER ENGINE (Synchronized across Team, Diary & Followup)
  // -------------------------------------------------------------
  function getCustomFiltersList() {
    try {
      let list = JSON.parse(localStorage.getItem(getScopedDiaryKey('AI_CUSTOM_FILTERS')) || '[]');
      if (!Array.isArray(list)) list = [];
      // Also extract any custom filters already present in diary contacts
      const entries = getLocalDiaryEntries();
      entries.forEach(e => {
        if (e.custom_filter) {
          const raw = String(e.custom_filter).replace(/^custom_/, '').trim();
          if (raw && !list.includes(raw) && !['phonebook', 'aarogyam_active', 'aarogyam_inactive', 'company'].includes(raw)) {
            list.push(raw);
          }
        }
      });
      return list;
    } catch (_) { return []; }
  }

  function addCustomFilter(filterName) {
    const clean = (filterName || '').trim();
    if (!clean) {
      alert('कृपया फ़िल्टर का नाम दर्ज करें!');
      return;
    }
    let list = getCustomFiltersList();
    if (!list.includes(clean)) {
      list.push(clean);
      localStorage.setItem(getScopedDiaryKey('AI_CUSTOM_FILTERS'), JSON.stringify(list));
      markMyTeamCloudDirty();
    }
    populateCustomFilterDropdowns();
    if (typeof showToast === 'function') showToast('✅ नया फ़िल्टर "' + clean + '" जुड़ गया!', 'success');
  }

  function openAddCustomFilterModal() {
    const name = prompt('नया फ़िल्टर का नाम दर्ज करें (उदा. वेस्टीज साथी, मोदीकेयर, विशेष ग्राहक):');
    if (name && name.trim()) {
      addCustomFilter(name.trim());
    }
  }

  function populateCustomFilterDropdowns() {
    const list = getCustomFiltersList();
    const catSelects = [
      document.getElementById('fuFilterCategory'),
      document.getElementById('diaryFilterCategory'),
      document.getElementById('diaryEntryCustomFilter'),
      document.getElementById('editContactCustomFilter'),
      document.getElementById('quickFilterSelect')
    ].filter(Boolean);
    catSelects.forEach(sel => {
      const curVal = sel.value;
      let customGroup = sel.querySelector('optgroup[data-custom="true"]') || sel.querySelector('optgroup[label*="कस्टम"]');
      if (!customGroup) {
        customGroup = document.createElement('optgroup');
        customGroup.label = 'Custom Filters';
        customGroup.setAttribute('data-custom', 'true');
        sel.appendChild(customGroup);
      } else {
        customGroup.label = 'Custom Filters';
      }
      customGroup.innerHTML = list.map(f => `<option value="custom_${f}">${f}</option>`).join('');
      if (curVal) {
        try { sel.value = curVal; } catch (_) { }
      }
    });
  }

  function filterFollowupEntries(rawList) {
    let entries = rawList.slice();
    const customList = getCustomFiltersList();

    // 1. Multi-Category / Dimension Filter
    let cats = [];
    if (Array.isArray(followupMultiFilter.categories) && followupMultiFilter.categories.length > 0) {
      cats = followupMultiFilter.categories.filter(c => c && c !== 'all');
    } else if (followupMultiFilter.category && followupMultiFilter.category !== 'all') {
      cats = [followupMultiFilter.category];
    } else if (currentFollowupFilter && currentFollowupFilter !== 'all') {
      cats = [currentFollowupFilter];
    }

    if (cats.length > 0) {
      const typeFilters = cats.filter(c => ['customer', 'team', 'autoship', 'prospect', 'joined', 'active', 'core', 'new_probable_team'].includes(c));
      const catNeedFilters = cats.filter(c => ['crop_doctor', 'pashupalan', 'health_wellness', 'beauty_care'].includes(c));
      const statusFilters = cats.filter(c => ['pending', 'done', 'no_target', 'target_pending'].includes(c));
      const dueFilters = cats.filter(c => c === 'dues');
      const sourceFilters = cats.filter(c => ['phonebook', 'company', 'netsurf', 'your_company', 'aarogyam_active', 'aarogyam_inactive'].includes(c));
      const customFilters = cats.filter(c => c.startsWith('custom_') || customList.includes(c));

      entries = entries.filter(e => {
        if (typeFilters.length > 0) {
          const matchType = typeFilters.some(t => {
            if (t === 'customer') return e.type === 'customer';
            if (t === 'team') return e.type === 'team';
            if (t === 'new_probable_team') return e.custom_filter === 'new_probable_team' || String(e.need || '').toLowerCase().includes('बिज़नेस') || String(e.need || '').toLowerCase().includes('probable') || (e.type === 'team' && !e.is_network_member);
            if (t === 'autoship') return e.type === 'autoship' || e.is_autoship;
            if (t === 'prospect') return e.type === 'team' && (e.team_status === 'prospect' || !e.team_status);
            if (t === 'joined') return e.type === 'team' && e.team_status === 'joined';
            if (t === 'active') return e.type === 'team' && e.team_status === 'active';
            if (t === 'core') return e.type === 'team' && e.team_status === 'core';
            return false;
          });
          if (!matchType) return false;
        }
        if (catNeedFilters.length > 0) {
          const n = String(e.need || '').toLowerCase();
          const matchNeed = catNeedFilters.some(cf => {
            if (cf === 'crop_doctor') return n.includes('crop') || n.includes('कृषि') || n.includes('agri') || n.includes('biofit');
            if (cf === 'pashupalan') return n.includes('pashu') || n.includes('पशु') || n.includes('cfc');
            if (cf === 'health_wellness') return n.includes('health') || n.includes('स्वास्थ्य') || n.includes('naturamore');
            if (cf === 'beauty_care') return n.includes('beauty') || n.includes('सौंदर्य') || n.includes('herbs');
            return false;
          });
          if (!matchNeed) return false;
        }

        // Status matching (if pending, done, no_target, or target_pending is selected)
        if (statusFilters.length > 0) {
          const matchStatus = statusFilters.some(s => {
            if (s === 'pending') return !e.followup_done;
            if (s === 'done') return !!e.followup_done;
            if (s === 'no_target') return !(Number(e.target_amount) > 0);
            if (s === 'target_pending') return (Number(e.target_amount) > 0) && ((Number(e.achieved_amount) || 0) < Number(e.target_amount));
            return false;
          });
          if (!matchStatus) return false;
        }

        // Dues matching
        if (dueFilters.length > 0) {
          if (Number(e.due_amount) <= 0) return false;
        }

        // Source matching
        if (sourceFilters.length > 0) {
          const matchSource = sourceFilters.some(s => {
            if (s === 'company' || s === 'netsurf' || s === 'your_company') {
              return Boolean((e.netsurf_id && String(e.netsurf_id).trim()) || (e.company_id && String(e.company_id).trim()) || (e.need && String(e.need).toLowerCase().includes('plan')) || (e.custom_filter && e.custom_filter.toLowerCase().includes('company')));
            }
            if (s === 'aarogyam_active') {
              return Boolean(e.is_active === true || e.is_active === 'true' || e.role === 'admin' || e.membership_level === 'vip' || (e.custom_filter && e.custom_filter.includes('aarogyam_active')));
            }
            if (s === 'aarogyam_inactive') {
              const isActBool = Boolean(e.is_active === true || e.is_active === 'true' || e.role === 'admin' || e.membership_level === 'vip' || (e.custom_filter && e.custom_filter.includes('aarogyam_active')));
              if (isActBool) return false;
              const isRefEntry = Boolean(e.is_referral_lead || e.custom_filter === 'aarogyam_inactive' || e.source === 'referral_link' || String(e.source || '').toLowerCase().includes('free_lead_form'));
              return isRefEntry;
            }
            if (s === 'phonebook') {
              return e.custom_filter === 'phonebook' || e.source === 'phonebook' || e.is_phonebook;
            }
            return false;
          });
          if (!matchSource) return false;
        }

        // Custom tags matching
        if (customFilters.length > 0) {
          const matchCustom = customFilters.some(cf => {
            const tag = cf.replace(/^custom_/, '').toLowerCase().trim();
            const cFilter = String(e.custom_filter || '').toLowerCase();
            const tags = Array.isArray(e.custom_tags) ? e.custom_tags.map(t => String(t).toLowerCase()) : [];
            const place = String(e.place || '').toLowerCase();
            const need = String(e.need || '').toLowerCase();
            return cFilter === cf.toLowerCase() || cFilter === tag || cFilter === 'custom_' + tag || cFilter.includes(tag) || tags.includes(tag) || place.includes(tag) || need.includes(tag);
          });
          if (!matchCustom) return false;
        }

        return true;
      });
    }

    // 2. Subject / Need Filter
    const subj = followupMultiFilter.subject || 'all';
    if (subj !== 'all') {
      entries = entries.filter(e => {
        const n = String(e.need || '').toLowerCase();
        if (subj === 'crop_doctor') return n.includes('crop') || n.includes('कृषि') || n.includes('biofit');
        if (subj === 'health_wellness') return n.includes('health') || n.includes('स्वास्थ्य') || n.includes('naturamore');
        if (subj === 'beauty_care') return n.includes('beauty') || n.includes('सौंदर्य') || n.includes('herbs');
        if (subj === 'pashupalan') return n.includes('pashu') || n.includes('पशु') || n.includes('cfc');
        if (subj === 'business_plan') return n.includes('business') || n.includes('बिज़नेस') || n.includes('plan');
        return n.includes(subj);
      });
    }

    // 3. Status Filter (Pending / Done / All)
    const stat = followupMultiFilter.status || 'all';
    if (stat === 'pending') {
      entries = entries.filter(e => !e.followup_done);
    } else if (stat === 'done') {
      entries = entries.filter(e => !!e.followup_done);
    }

    // 4. Date Filter
    if (currentFollowupDateFilter) {
      entries = entries.filter(e => {
        const cDate = (e.created_at || '').split('T')[0];
        return cDate === currentFollowupDateFilter || e.next_followup_date === currentFollowupDateFilter;
      });
    }

    // 5. Universal Search Query (Name, Mobile, Place, Crop, Need, Netsurf ID, Aarogyam ID)
    const uQ = String(universalFollowupSearchQuery || '').trim().toLowerCase();
    if (uQ) {
      const qDig = uQ.replace(/\D/g, '');
      entries = entries.filter(e =>
        (e.name || '').toLowerCase().includes(uQ) ||
        (e.place || '').toLowerCase().includes(uQ) ||
        (e.crop_name || '').toLowerCase().includes(uQ) ||
        (e.need || '').toLowerCase().includes(uQ) ||
        (e.netsurf_id || '').toLowerCase().includes(uQ) ||
        (e.company_id || '').toLowerCase().includes(uQ) ||
        (e.aarogyam_id || '').toLowerCase().includes(uQ) ||
        (e.share_id || '').toLowerCase().includes(uQ) ||
        (String(e.mobile || '').includes(uQ)) ||
        (qDig.length >= 2 && sanitize10DigitMobile(e.mobile || '').includes(qDig))
      );
    }

    return entries;
  }

  function updateFollowupFilterBadgesUI() {
    const activeCats = (followupMultiFilter.categories && followupMultiFilter.categories.length > 0) ? followupMultiFilter.categories : ['all'];
    const container = document.getElementById('fuActiveFilterBadgesContainer');
    if (container) {
      if (activeCats.includes('all') || activeCats.length === 0) {
        container.innerHTML = `<span style="font-size:0.75rem; color:#64748b; font-weight:700;">🌟 सभी श्रेणियां सक्रिय हैं</span>`;
      } else {
        const labels = {
          pending: '⏳ पेंडिंग',
          done: '✅ संपन्न',
          customer: '🌾 किसान',
          team: '🤝 टीम',
          autoship: '🎁 ऑटो कंज्यूमर',
          company: '🏢 कंपनी',
          aarogyam_active: '🟢 एक्टिव',
          aarogyam_inactive: '⚪ इनएक्टिव',
          phonebook: '📱 फ़ोन बुक',
          prospect: '1️⃣ प्रोस्पेक्ट',
          joined: '2️⃣ जॉइन',
          active: '3️⃣ सक्रिय साथी',
          core: '4️⃣ कोर लीडर',
          dues: '💳 उधारी'
        };
        container.innerHTML = activeCats.map(c => {
          const lbl = labels[c] || c.replace(/^custom_/, '🏷️ ');
          return `
            <span style="display:inline-flex; align-items:center; gap:4px; background:#eff6ff; color:#0052cc; border:1.5px solid #bfdbfe; font-size:0.75rem; font-weight:900; padding:3px 8px; border-radius:12px; margin-right:4px; margin-bottom:4px;">
              ${lbl}
              <button type="button" onclick="window.AarogyamETailer.toggleFollowupMultiFilter('${c}')" style="background:none; border:none; color:#dc2626; font-size:0.80rem; font-weight:900; cursor:pointer; padding:0 2px;">✕</button>
            </span>
          `;
        }).join('') + `<span style="font-size:0.72rem; color:#475569; font-weight:800; margin-left:4px;">(${activeCats.length} फ़िल्टर सक्रिय)</span>`;
      }
    }

    // Update Quick Pills styling
    document.querySelectorAll('.fu-quick-pill').forEach(btn => {
      const f = btn.getAttribute('data-filter') || '';
      if (activeCats.includes(f)) {
        btn.classList.add('active');
        btn.style.background = '#0052cc';
        btn.style.color = '#ffffff';
        btn.style.borderColor = '#0052cc';
      } else {
        btn.classList.remove('active');
        btn.style.background = btn.getAttribute('data-bg') || '#f1f5f9';
        btn.style.color = btn.getAttribute('data-color') || '#0f172a';
        btn.style.borderColor = btn.getAttribute('data-border') || '#cbd5e1';
      }
    });

    const catEl = document.getElementById('fuFilterCategory');
    if (catEl && !activeCats.includes('all')) {
      try { catEl.value = activeCats[activeCats.length - 1]; } catch (_) { }
    } else if (catEl) {
      try { catEl.value = 'all'; } catch (_) { }
    }
  }

  function toggleFollowupMultiFilter(catValue) {
    if (!followupMultiFilter.categories) followupMultiFilter.categories = ['all'];

    if (!catValue || catValue === 'all') {
      followupMultiFilter.categories = ['all'];
      followupMultiFilter.category = 'all';
      currentFollowupFilter = 'all';
    } else {
      followupMultiFilter.categories = followupMultiFilter.categories.filter(c => c !== 'all');
      const idx = followupMultiFilter.categories.indexOf(catValue);
      if (idx >= 0) {
        followupMultiFilter.categories.splice(idx, 1);
      } else {
        followupMultiFilter.categories.push(catValue);
      }
      if (followupMultiFilter.categories.length === 0) {
        followupMultiFilter.categories = ['all'];
        followupMultiFilter.category = 'all';
        currentFollowupFilter = 'all';
      } else {
        followupMultiFilter.category = followupMultiFilter.categories[followupMultiFilter.categories.length - 1];
        currentFollowupFilter = followupMultiFilter.category;
      }
    }

    updateFollowupFilterBadgesUI();
    renderDiaryFollowups();
    if (typeof updateHubQueueProgressUI === 'function') updateHubQueueProgressUI();
  }

  function clearStaleFollowupSelections() {
    selectedContactIds.clear();
    hubCurrentQueueIndex = 0;
    lastAlignedTargetId = null;
    followupCurrentPage = 1;
    const sa = document.getElementById('selectAllFollowupCheckbox');
    if (sa) sa.checked = false;
    updateQueueBadge();
  }

  function applyFollowupMultiFilters() {
    const catEl = document.getElementById('fuFilterCategory');
    const subjEl = document.getElementById('fuFilterSubject');
    const statEl = document.getElementById('fuFilterStatus');

    const val = (catEl && catEl.value) ? catEl.value : 'all';
    followupMultiFilter.categories = [val];
    followupMultiFilter.category = val;
    if (subjEl) followupMultiFilter.subject = subjEl.value || 'all';
    if (statEl) followupMultiFilter.status = statEl.value || 'all';

    currentFollowupFilter = val;
    clearStaleFollowupSelections();

    if (val === 'aarogyam_inactive') {
      const sel = document.getElementById('hubMainSubjectSelect');
      if (sel && sel.value !== 'custom_msg') {
        sel.value = 'id_activation';
        handleMainSubjectChange('id_activation');
      }
    }

    updateFollowupFilterBadgesUI();
    renderDiaryFollowups();
    if (typeof updateHubQueueProgressUI === 'function') updateHubQueueProgressUI();
  }

  function resetFollowupMultiFilters() {
    followupMultiFilter = { category: 'all', categories: ['all'], subject: 'all', status: 'all' };
    const catEl = document.getElementById('fuFilterCategory');
    const subjEl = document.getElementById('fuFilterSubject');
    const statEl = document.getElementById('fuFilterStatus');
    if (catEl) catEl.value = 'all';
    if (subjEl) subjEl.value = 'all';
    if (statEl) statEl.value = 'all';

    currentFollowupFilter = 'all';
    clearStaleFollowupSelections();
    updateFollowupFilterBadgesUI();
    renderDiaryFollowups();
    if (typeof updateHubQueueProgressUI === 'function') updateHubQueueProgressUI();
  }

  function setFollowupQuickFilter(catValue) {
    const val = catValue || 'all';
    const catEl = document.getElementById('fuFilterCategory');
    if (catEl) catEl.value = val;
    applyFollowupMultiFilters();
  }

  function setFollowupFilter(filter) {
    toggleFollowupMultiFilter(filter);

    const pills = document.querySelectorAll('.status-pill-btn[data-fu-filter], .followup-filter-chip');
    pills.forEach(pill => {
      const f = pill.getAttribute('data-fu-filter') || '';
      const onclickAttr = pill.getAttribute('onclick') || '';
      if (f === filter || onclickAttr.includes(`'${filter}'`)) {
        pill.classList.add('active');
        pill.style.background = '#000000';
        pill.style.color = '#ffffff';
        pill.style.borderColor = '#000000';
      } else {
        pill.classList.remove('active');
        pill.style.background = '#ffffff';
        pill.style.color = '#000000';
        pill.style.borderColor = '#94a3b8';
      }
    });
    renderDiaryFollowups();
    if (typeof updateHubQueueProgressUI === 'function') updateHubQueueProgressUI();
  }

  function openLevelRoadmapModal(lvlNum) {
    let modal = document.getElementById('levelDetailInfoModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'levelDetailInfoModal';
      modal.className = 'game-modal-overlay';
      modal.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:2000000100; align-items:center; justify-content:center; padding:14px; box-sizing:border-box;';
      modal.innerHTML = `
        <div style="background:#0f172a; border:2px solid #3b82f6; border-radius:14px; max-width:520px; width:100%; max-height:90vh; overflow-y:auto; box-shadow:0 10px 40px rgba(0,0,0,0.8); padding:18px; position:relative; color:#ffffff;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; border-bottom:1.5px solid #1e3a8a; padding-bottom:10px;">
            <h3 id="lvlModalTitle" style="margin:0; font-size:1.1rem; font-weight:900; color:#ffffff; display:flex; align-items:center; gap:8px;">
              <span>🎮</span> <span>8-लेवल लीडरशिप प्रोग्रेस व रोडमैप</span>
            </h3>
            <button type="button" onclick="document.getElementById('levelDetailInfoModal').style.display='none'" style="background:#dc2626; border:none; color:#ffffff; font-size:1.1rem; font-weight:900; width:32px; height:32px; border-radius:50%; cursor:pointer; display:flex; align-items:center; justify-content:center;">✕</button>
          </div>
          <div id="lvlModalBody"></div>
          <div style="margin-top:16px; text-align:center;">
            <button type="button" onclick="document.getElementById('levelDetailInfoModal').style.display='none'" style="background:#2563eb; color:#ffffff; border:none; padding:10px 24px; border-radius:8px; font-weight:900; font-size:0.90rem; cursor:pointer; width:100%;">
              ✓ समझ गया (Close)
            </button>
          </div>
        </div>
      `;
      modal.onclick = function (e) { if (e.target === modal) modal.style.display = 'none'; };
      document.body.appendChild(modal);
    }
    openLevelInfoModal(lvlNum || 1);
  }

  function resolveKbCustomerByMobile(mob) {
    const cleanMob = sanitize10DigitMobile(mob || '');
    if (cleanMob.length !== 10) return null;
    try {
      const kbArr = (typeof getKbEntries === 'function')
        ? getKbEntries()
        : ((window.AarogyamKbPro && typeof window.AarogyamKbPro.getEntries === 'function') ? window.AarogyamKbPro.getEntries() : []);
      const myMob = getUserMobile();
      const hit = (Array.isArray(kbArr) ? kbArr : []).find(x =>
        sanitize10DigitMobile(x.customer_mobile) === cleanMob || sanitize10DigitMobile(x.distributor_mobile) === cleanMob
      );
      if (hit) {
        const isMeCust = (myMob && sanitize10DigitMobile(hit.customer_mobile) === myMob && sanitize10DigitMobile(hit.distributor_mobile) !== myMob);
        return {
          id: 'kb_' + cleanMob,
          name: isMeCust ? (hit.distributor_name || 'साथी / सप्लायर') : (hit.customer_name || 'ग्राहक'),
          mobile: cleanMob,
          place: isMeCust ? '' : (hit.customer_place || ''),
          type: isMeCust ? 'team' : 'customer',
          source: 'khata',
          activity_log: []
        };
      }
    } catch (_) { }
    return null;
  }

  function resolveContactUnified(id, mobile) {
    const entries = getLocalDiaryEntries();
    const cleanId = String(id || '').trim();
    const cleanMob = sanitize10DigitMobile(mobile || id || '');
    let entry = entries.find(e =>
      (cleanId && (String(e.id) === cleanId || e.id === cleanId)) ||
      (cleanMob && sanitize10DigitMobile(e.mobile) === cleanMob)
    );
    const netHit = cleanMob.length === 10 ? resolveNetworkMemberByMobile(cleanMob) : null;
    if (!entry && cleanMob.length === 10) {
      entry = netHit || resolveKbCustomerByMobile(cleanMob) || lastActiveCallEntry;
    } else if (entry && netHit) {
      entry = Object.assign({}, entry, {
        id: netHit.id || entry.id,
        name: netHit.name || entry.name,
        type: 'team',
        is_network_member: true,
        is_side_diary: true,
        promoted_to_team: true,
        target_amount: Number(netHit.target_amount) || 0,
        achieved_amount: Number(netHit.achieved_amount) || 0,
        retail_target: Number(netHit.retail_target) || 0,
        retail_achieved: Number(netHit.retail_achieved) || 0,
        power_cf: Number(netHit.power_cf) || 0,
        team1_achieved: Number(netHit.team1_achieved) || 0,
        target_start_date: netHit.target_start_date || entry.target_start_date || '',
        target_end_date: netHit.target_end_date || entry.target_end_date || ''
      });
    }
    return { entry, entries, cleanId, cleanMob, netHit };
  }

  function getHistoryCountForMobile(mob) {
    const cleanMob = sanitize10DigitMobile(mob || '');
    if (cleanMob.length !== 10) return 0;
    const hit = getLocalDiaryEntries().find(e => sanitize10DigitMobile(e.mobile) === cleanMob);
    if (hit && Array.isArray(hit.activity_log)) return hit.activity_log.length;
    const netHit = resolveNetworkMemberByMobile(cleanMob);
    if (netHit && Array.isArray(netHit.activity_log)) return netHit.activity_log.length;
    return 0;
  }

  function buildUnifiedCardActionBar(opts) {
    const o = opts || {};
    const cid = String(o.contactId || '').replace(/['"\\<>]/g, '');
    const mob = sanitize10DigitMobile(o.mobile || '');
    const histCount = o.historyCount !== undefined ? Math.max(0, Number(o.historyCount) || 0) : getHistoryCountForMobile(mob);
    const callJs = o.callJs || `window.AarogyamETailer.openCallQueue('${cid}', '${mob}')`;
    const remarkJs = o.remarkJs || `window.AarogyamETailer.openRemarkAndPlanModal('${cid}', '${mob}')`;
    const historyJs = o.historyJs || `window.AarogyamETailer.openContactHistoryModal('${cid}', '${mob}')`;
    const waJs = o.waJs || `window.AarogyamETailer.openUnifiedCardWhatsApp('${cid}', '${mob}')`;
    const stopProp = o.stopPropagation ? 'event.stopPropagation();' : '';

    return `
      <div class="ai-card-action-bar"${o.stopPropagation ? ' onclick="event.stopPropagation();"' : ''}>
        <button type="button" class="ai-card-action-btn ai-card-action-btn--call"
          onclick="${stopProp}${callJs}" title="कॉल करें">📞 कॉल</button>
        <button type="button" class="ai-card-action-btn ai-card-action-btn--remark"
          onclick="${stopProp}${remarkJs}" title="रिमार्क / टारगेट लिखें">📝 रिमार्क</button>
        <button type="button" class="ai-card-action-btn ai-card-action-btn--history"
          onclick="${stopProp}${historyJs}" title="पूरी हिस्ट्री देखें">📜 हिस्ट्री${histCount > 0 ? ` (${histCount})` : ''}</button>
        <button type="button" class="ai-card-action-btn ai-card-action-btn--wa"
          onclick="${stopProp}${waJs}" title="WhatsApp संदेश भेजें">💬 WhatsApp</button>
      </div>
    `;
  }

  function openUnifiedCardWhatsApp(id, mobile) {
    const resolved = resolveContactUnified(id, mobile);
    const entry = resolved.entry;
    const cleanM = sanitize10DigitMobile((entry && entry.mobile) || mobile || id || '');
    if (cleanM.length !== 10) {
      if (typeof showToast === 'function') showToast('⚠️ मान्य मोबाइल नंबर नहीं मिला!', 'warning');
      return;
    }
    const isFollowupDiaryCtx = Boolean(document.getElementById('hubMessagePreviewText') && followupSourceMode === 'diary');
    const msgKey = isFollowupDiaryCtx ? getActiveFollowupMessageKey() : 'direct_wa';
    if (isFollowupDiaryCtx) {
      const sentTs = isMessageSentWithin24h(cleanM, msgKey);
      if (sentTs > 0 && !confirm(`⚠️ ${(entry && entry.name) || cleanM} को यह संदेश पिछले 24 घंटे में (${new Date(sentTs).toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' })}) भेजा जा चुका है।\n\nक्या आप फिर भी दोबारा भेजना चाहते हैं?`)) {
        return;
      }
    }
    if (!isFollowupDiaryCtx && entry && Number(entry.target_amount) > 0) {
      shareTargetForContactOnWhatsApp(entry.id || cleanM, cleanM);
      return;
    }

    const sName = getUserDisplayName();
    const sMob = getUserMobile();
    const shareId = getAppUserShareId();
    const previewTxt = isFollowupDiaryCtx ? (document.getElementById('hubMessagePreviewText')?.textContent || '').trim() : '';
    let msg = '';
    if (previewTxt) {
      msg = previewTxt.replace(/किसान साथी|साथी|ग्राहक/g, (entry && entry.name) || 'जी');
    } else {
      const link = 'https://aarogyamindia.online/?share_id=' + encodeURIComponent(shareId);
      msg = `🙏 *नमस्ते ${(entry && entry.name) || 'जी'}!*\n\nआरोग्यम इंडिया से संपर्क करने हेतु धन्यवाद। हमारे जैविक कृषि व स्वास्थ्य उत्पाद देखें:\n👉 ${link}\n\n— *${sName}*${sMob ? ` (${sMob})` : ''}`;
    }
    window.open(`https://api.whatsapp.com/send?phone=91${cleanM}&text=${encodeURIComponent(msg)}`, '_blank');
    if (isFollowupDiaryCtx) recordFollowupMessageSent(cleanM, msgKey);

    try {
      const entries = resolved.entries;
      let target = entries.find(x => sanitize10DigitMobile(x.mobile) === cleanM);
      if (!target && entry) {
        target = Object.assign({}, entry);
        entries.unshift(target);
      }
      if (target) {
        if (!Array.isArray(target.activity_log)) target.activity_log = [];
        target.activity_log.unshift({
          type: 'whatsapp',
          remark: '💬 WhatsApp संदेश भेजा गया',
          timestamp: new Date().toISOString()
        });
        target.followup_done = true;
        saveLocalDiaryEntries(entries);
        syncDiaryToVaultAsync(entries);
      }
      incrementTodayActionCount('wa');
      if (typeof renderDiaryFollowups === 'function') renderDiaryFollowups();
      if (typeof renderTodoPlanner === 'function') renderTodoPlanner();
      if (typeof updateHubQueueProgressUI === 'function') updateHubQueueProgressUI();
    } catch (_) { }
  }

  let activeFollowupEntry = null;
  function openSmartFollowupPicker(entryId, mobile) {
    const resolved = resolveContactUnified(entryId, mobile);
    const entry = resolved.entry;
    if (!entry) return;
    activeFollowupEntry = entry;
    const modal = document.getElementById('smartFollowupPickerModal');
    if (modal) {
      modal.style.display = 'flex';
      modal.classList.add('active');
    } else {
      openUnifiedCardWhatsApp(entry.id || entryId, entry.mobile || mobile);
    }
  }

  function closeSmartFollowupPicker() {
    const modal = document.getElementById('smartFollowupPickerModal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.remove('active');
    }
  }

  function sendSmartFollowupOption(optionType) {
    const e = activeFollowupEntry;
    if (!e) return;
    const msgKey = getActiveFollowupMessageKey();
    const sentTs = isMessageSentWithin24h(e.mobile, msgKey);
    if (sentTs > 0 && !confirm(`⚠️ ${e.name || e.mobile} को यह संदेश पिछले 24 घंटे में (${new Date(sentTs).toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' })}) भेजा जा चुका है।\n\nक्या आप फिर भी दोबारा भेजना चाहते हैं?`)) {
      return;
    }
    const sMob = getUserMobile();
    const sName = getUserDisplayName();
    const shareId = getAppUserShareId();
    const link = 'https://aarogyamindia.online/?share_id=' + encodeURIComponent(shareId);
    let msg = `नमस्ते ${e.name} जी! आरोग्यम इंडिया से संपर्क करने हेतु धन्यवाद।
${link}
— ${sName}`;
    window.open(`https://api.whatsapp.com/send?phone=91${e.mobile}&text=${encodeURIComponent(msg)}`, '_blank');
    recordFollowupMessageSent(e.mobile, msgKey);

    // Update Activity Log & Increment WhatsApp Counter (Point 7)
    try {
      const entries = getLocalDiaryEntries();
      const target = entries.find(x => x.id === e.id || sanitize10DigitMobile(x.mobile) === sanitize10DigitMobile(e.mobile));
      if (target) {
        if (!target.activity_log) target.activity_log = [];
        target.activity_log.unshift({
          type: 'whatsapp',
          remark: '💬 WhatsApp फॉलो-अप संदेश भेजा गया',
          timestamp: new Date().toISOString()
        });
        target.followup_done = true;
        saveLocalDiaryEntries(entries);
        syncDiaryToVaultAsync(entries);
      }

      incrementTodayActionCount('wa');
    } catch (_) { }
  }

  function acceptIncomingKhata(kdataToken) {
    // Graceful placeholder
  }

  function checkIncomingKhataShare() {
    // Graceful placeholder
  }


  // Unified Aggregator for all Outreach Contacts (Diary + Direct Team + Khatabook)
  function getAllOutreachContacts() {
    const unifiedMap = new Map();
    const hiddenSet = getHiddenMobilesSet();

    // 1. Local Diary Entries (Highest Priority)
    try {
      const diary = getLocalDiaryEntries();
      diary.forEach(d => {
        const m = sanitize10DigitMobile(d.mobile || "");
        if (m && !hiddenSet.has(m) && !hiddenSet.has(d.id)) {
          unifiedMap.set(m, {
            id: d.id || ("diary_" + m),
            name: d.name || "किसान साथी",
            mobile: m,
            place: d.place || "",
            type: d.type || "customer",
            team_status: d.team_status || (d.type === "team" ? "prospect" : undefined),
            need: d.need || "crop_doctor",
            sub_item_id: d.sub_item_id || "",
            sub_item_title: d.sub_item_title || "",
            is_autoship: !!d.is_autoship,
            is_active: d.is_active !== undefined ? !!d.is_active : (d.type === 'team'),
            is_registered: !!d.is_registered,
            aarogyam_id: d.aarogyam_id || d.share_id || "",
            netsurf_id: d.netsurf_id || "",
            source: d.source || "diary",
            followup_done: !!d.followup_done,
            due_amount: d.due_amount || 0,
            created_at: d.created_at || new Date().toISOString()
          });
        }
      });
    } catch (_) { }

    // 2. Direct Referrals / Team Members (Unified without duplicating)
    try {
      let refs = JSON.parse(localStorage.getItem("AI_DIRECT_REFERRALS_CACHE") || "[]");
      if (!refs.length) {
        refs = JSON.parse(localStorage.getItem("AOI_DIRECT_REFERRALS_LEDGER") || "[]");
      }
      refs.forEach(r => {
        const m = sanitize10DigitMobile(r.mobile || r.phone || "");
        if (m && !hiddenSet.has(m) && !hiddenSet.has(r.id)) {
          const isMemberActive = Boolean(r.is_active === true || r.is_active === 'true' || r.role === 'admin' || r.membership_level === 'vip');
          if (!unifiedMap.has(m)) {
            unifiedMap.set(m, {
              id: r.id || ("team_" + m),
              name: r.full_name || r.name || "टीम साथी",
              mobile: m,
              place: r.district || r.address || r.place || "",
              type: "team",
              team_status: "joined",
              need: "crop_doctor",
              is_active: isMemberActive,
              is_registered: true,
              aarogyam_id: r.share_id || "",
              netsurf_id: r.netsurf_id || "",
              source: "team",
              followup_done: false,
              due_amount: 0,
              created_at: r.created_at || new Date().toISOString()
            });
          } else {
            const existing = unifiedMap.get(m);
            if (existing.is_active === undefined) existing.is_active = isMemberActive;
            if (!existing.aarogyam_id && r.share_id) existing.aarogyam_id = r.share_id;
            if (!existing.netsurf_id && r.netsurf_id) existing.netsurf_id = r.netsurf_id;
          }
        }
      });
    } catch (_) { }

    // 3. Khatabook Parties
    try {
      const kb = getKbEntries();
      kb.forEach(k => {
        const m = sanitize10DigitMobile(k.customer_mobile || "");
        if (m && !hiddenSet.has(m) && !hiddenSet.has(k.id) && !unifiedMap.has(m)) {
          unifiedMap.set(m, {
            id: k.id || ("khata_" + m),
            name: k.customer_name || "खाता ग्राहक",
            mobile: m,
            place: k.customer_place || "",
            type: "customer",
            need: "khata_due",
            source: "khatabook",
            due_amount: Number(k.amount || 0),
            followup_done: false,
            created_at: k.created_at || new Date().toISOString()
          });
        }
      });
    } catch (_) { }

    return Array.from(unifiedMap.values());
  }

  let followupCurrentPage = 1;
  const followupPageSize = 20;

  function ensureAarogyamTeamId(entryOrMember) {
    if (!entryOrMember) return '';
    if (entryOrMember.aiid && String(entryOrMember.aiid).trim()) {
      return String(entryOrMember.aiid).trim();
    }
    if (entryOrMember.aarogyam_id && String(entryOrMember.aarogyam_id).trim()) {
      return String(entryOrMember.aarogyam_id).trim();
    }
    if (entryOrMember.share_id && String(entryOrMember.share_id).startsWith('AI')) {
      return String(entryOrMember.share_id).trim();
    }
    const mob = sanitize10DigitMobile(entryOrMember.mobile || entryOrMember.phone || '');
    if (mob && mob.length >= 6) {
      return 'AI' + mob.slice(-6);
    }
    return 'AI' + Math.floor(100000 + Math.random() * 900000);
  }

  let todoKhataCurrentPage = 1;
  const todoKhataPageSize = 15;
  let todoKhataSearchQuery = '';
  let todoKhataFilterType = 'all';

  let todoGeneralCurrentPage = 1;
  const todoGeneralPageSize = 15;
  let todoGeneralSearchQuery = '';
  let todoGeneralFilterType = 'all';

  let todoHistorySearchQuery = '';
  let todoHistoryFilterType = 'all';

  function setTodoKhataFilter(type) {
    todoKhataFilterType = type || 'all';
    todoKhataCurrentPage = 1;
    document.querySelectorAll('.todo-khata-filter-btn').forEach(btn => {
      const isAct = (btn.dataset.filter === todoKhataFilterType);
      btn.style.background = isAct ? '#dc2626' : '#fee2e2';
      btn.style.color = isAct ? '#ffffff' : '#991b1b';
      btn.style.border = isAct ? 'none' : '1px solid #fca5a5';
    });
    renderTodoPlanner();
  }

  function handleTodoKhataSearch(val) {
    todoKhataSearchQuery = (val || '').toLowerCase().trim();
    todoKhataCurrentPage = 1;
    renderTodoPlanner();
  }

  function setTodoGeneralFilter(type) {
    todoGeneralFilterType = type || 'all';
    todoGeneralCurrentPage = 1;
    document.querySelectorAll('.todo-gen-filter-btn').forEach(btn => {
      const isAct = (btn.dataset.filter === todoGeneralFilterType);
      btn.style.background = isAct ? '#16a34a' : '#dcfce7';
      btn.style.color = isAct ? '#ffffff' : '#14532d';
      btn.style.border = isAct ? 'none' : '1px solid #86efac';
    });
    renderTodoPlanner();
  }

  function handleTodoGeneralSearch(val) {
    todoGeneralSearchQuery = (val || '').toLowerCase().trim();
    todoGeneralCurrentPage = 1;
    renderTodoPlanner();
  }

  function setTodoHistoryFilter(type) {
    todoHistoryFilterType = type || 'all';
    todoHistoryCurrentPage = 1;
    document.querySelectorAll('.todo-hist-filter-btn').forEach(btn => {
      const isAct = (btn.dataset.filter === todoHistoryFilterType);
      btn.style.background = isAct ? '#1d4ed8' : '#dbeafe';
      btn.style.color = isAct ? '#ffffff' : '#1e40af';
      btn.style.border = isAct ? 'none' : '1px solid #93c5fd';
    });
    renderTodoPlanner();
  }

  function handleTodoHistorySearch(val) {
    todoHistorySearchQuery = (val || '').toLowerCase().trim();
    todoHistoryCurrentPage = 1;
    renderTodoPlanner();
  }

  function buildTodoPaginationUI(currentPage, totalPages, totalItems, changeFnName, themeColor, themeBg) {
    if (totalPages <= 1) {
      return totalItems > 0 ? `
        <div style="text-align:center; margin-top:12px; padding:6px; font-size:0.80rem; font-weight:800; color:${themeColor};">
          कुल ${totalItems} आइटम (पेज 1/1)
        </div>
      ` : '';
    }

    let pageBtnsHtml = '';
    const startP = Math.max(1, currentPage - 2);
    const endP = Math.min(totalPages, startP + 4);

    for (let p = startP; p <= endP; p++) {
      const isCurr = (p === currentPage);
      pageBtnsHtml += `
        <button type="button" onclick="window.AarogyamETailer.${changeFnName}(${p})" style="${isCurr ? 'background:' + themeColor + '; color:#ffffff; font-weight:900;' : 'background:#ffffff; color:#0f172a; font-weight:700;'} border:1.5px solid ${themeColor}; border-radius:6px; min-width:32px; height:32px; font-size:0.82rem; cursor:pointer; padding:0 6px;">
          ${p}
        </button>
      `;
    }

    return `
      <div style="display:flex; justify-content:center; align-items:center; gap:6px; flex-wrap:wrap; margin-top:14px; padding-top:12px; border-top:1.5px solid ${themeBg};">
        <button type="button" onclick="window.AarogyamETailer.${changeFnName}(${currentPage - 1})" ${currentPage <= 1 ? 'disabled style="opacity:0.4; cursor:not-allowed;' : 'style="cursor:pointer;'} padding:6px 12px; font-size:0.80rem; font-weight:800; border-radius:6px; background:${themeBg}; color:${themeColor}; border:1.5px solid ${themeColor};">
          ◀ पिछला
        </button>
        ${pageBtnsHtml}
        <button type="button" onclick="window.AarogyamETailer.${changeFnName}(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled style="opacity:0.4; cursor:not-allowed;' : 'style="cursor:pointer;'} padding:6px 12px; font-size:0.80rem; font-weight:800; border-radius:6px; background:${themeBg}; color:${themeColor}; border:1.5px solid ${themeColor};">
          अगला ▶
        </button>
        <span style="font-size:0.80rem; font-weight:800; color:#475569; margin-left:6px;">
          (पेज ${currentPage}/${totalPages} • कुल ${totalItems})
        </span>
      </div>
    `;
  }

  function changeTodoKhataPage(p) {
    todoKhataCurrentPage = Number(p) || 1;
    renderTodoPlanner();
    const el = document.getElementById('todoKhataList');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function changeTodoGeneralPage(p) {
    todoGeneralCurrentPage = Number(p) || 1;
    renderTodoPlanner();
    const el = document.getElementById('todoTodayList');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function openKhataForContact(mobile) {
    const clean = sanitize10DigitMobile(mobile);
    if (!clean) return;
    const ledgerModal = document.getElementById('kbCustomerLedgerModal');
    if (ledgerModal && typeof openCustomerLedger === 'function') {
      openCustomerLedger(clean);
    } else {
      window.location.href = '/pages/myteam-bahikhata.html?openCustomer=' + encodeURIComponent(clean);
    }
  }

  let todoHistoryCurrentPage = 1;
  const todoHistoryPageSize = 15;

  function changeTodoHistoryPage(p) {
    todoHistoryCurrentPage = Number(p) || 1;
    renderTodoPlanner();
    const histEl = document.getElementById('todoHistoryList');
    if (histEl) histEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function changeFollowupPage(p) {
    followupCurrentPage = Number(p) || 1;
    renderDiaryFollowups();
    const listEl = document.getElementById('diaryFollowupList');
    if (listEl) listEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function renderFollowupPagination(totalCount, currentPage, totalPages) {
    const pagWrap = document.getElementById('followupPaginationControls');
    if (!pagWrap) return;
    if (totalCount <= followupPageSize) {
      pagWrap.innerHTML = totalCount > 0 ? `<div style="text-align:center; margin:8px auto;"><span style="display:inline-block; background:#0f172a; color:#ffffff !important; font-size:0.86rem; font-weight:900; padding:6px 18px; border-radius:20px; box-shadow:0 2px 8px rgba(0,0,0,0.25);">कुल ${totalCount} संपर्क (पेज 1/1)</span></div>` : '';
      return;
    }

    pagWrap.innerHTML = `
      <div style="display:flex; justify-content:center; align-items:center; gap:10px; margin:16px 0; padding:10px; background:#ffffff; border:2px solid #000000; border-radius:10px; box-shadow:0 2px 6px rgba(0,0,0,0.06);">
        <button type="button" onclick="window.AarogyamETailer.changeFollowupPage(${currentPage - 1})" ${currentPage <= 1 ? 'disabled style="opacity:0.4; cursor:not-allowed; background:#e2e8f0; color:#64748b; padding:8px 16px; border-radius:8px; font-weight:900; border:1.5px solid #cbd5e1;"' : 'style="background:#000000; color:#ffffff; padding:8px 16px; border-radius:8px; font-weight:900; cursor:pointer; border:none;"'}>
          ◀ पिछला
        </button>
        <span style="font-size:0.88rem; font-weight:900; color:#000000;">
          पेज ${currentPage} / ${totalPages} <span style="font-size:0.78rem; color:#ffffff !important; font-weight:900;">(कुल ${totalCount} संपर्क)</span>
        </span>
        <button type="button" onclick="window.AarogyamETailer.changeFollowupPage(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled style="opacity:0.4; cursor:not-allowed; background:#e2e8f0; color:#64748b; padding:8px 16px; border-radius:8px; font-weight:900; border:1.5px solid #cbd5e1;"' : 'style="background:#000000; color:#ffffff; padding:8px 16px; border-radius:8px; font-weight:900; cursor:pointer; border:none;"'}>
          अगला ▶
        </button>
      </div>
    `;
  }

  let followupSourceMode = 'diary'; // 'diary' | 'network'
  let networkFollowupScope = 'all';
  let networkFollowupMsgMode = 'reminder'; // 'reminder' | 'general' | 'payout'
  let universalFollowupSearchQuery = '';
  let networkSearchQuery = '';
  let pinnedLeaderMobile = '';
  let pinnedLeaderLeg = 'all'; // 'all' | 'team_1' | 'team_2'
  let cachedNetworkFollowupList = [];

  const FU_MSG_24H_TTL_MS = 24 * 60 * 60 * 1000;

  function getActiveFollowupMessageKey() {
    if (followupSourceMode === 'network' && networkFollowupMsgMode === 'reminder') {
      return 'net:reminder';
    }
    if (followupSourceMode === 'network' && networkFollowupMsgMode === 'payout') {
      return 'net:payout';
    }
    if (followupSourceMode === 'network' && networkFollowupMsgMode === 'zero_target') {
      return 'net:zero_target';
    }
    const mainSubj = document.getElementById('hubMainSubjectSelect')?.value || 'crop_doctor';
    const subId = document.getElementById('hubSubItemSelect')?.value || 'default';
    const customBox = document.getElementById('hubCustomMsgBox');
    const isCustomOpen = customBox && customBox.style.display && customBox.style.display !== 'none';
    if (mainSubj === 'custom_msg' || isCustomOpen || window.hubCustomMessageLocked) {
      const txt = (document.getElementById('hubCustomMessageInput')?.value || '').trim();
      let h = 0;
      for (let i = 0; i < txt.length; i++) h = ((h << 5) - h + txt.charCodeAt(i)) | 0;
      return `custom:${subId || ('h' + Math.abs(h))}`;
    }
    return `tpl:${mainSubj}:${subId}`;
  }

  function loadFuSent24hStore() {
    const key = getScopedDiaryKey('AI_FU_MSG_SENT_LOG_24H');
    const now = Date.now();
    let store = {};
    try { store = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (_) { store = {}; }
    if (typeof store !== 'object' || store === null) store = {};
    let changed = false;
    Object.keys(store).forEach(msgKey => {
      const bucket = store[msgKey];
      if (!bucket || typeof bucket !== 'object') {
        delete store[msgKey];
        changed = true;
        return;
      }
      Object.keys(bucket).forEach(mob => {
        const ts = Number(bucket[mob]) || 0;
        if (!ts || (now - ts) > FU_MSG_24H_TTL_MS) {
          delete bucket[mob];
          changed = true;
        }
      });
      if (Object.keys(bucket).length === 0) {
        delete store[msgKey];
        changed = true;
      }
    });
    if (changed) {
      try { localStorage.setItem(key, JSON.stringify(store)); } catch (_) { }
    }
    return store;
  }

  function saveFuSent24hStore(store) {
    try {
      localStorage.setItem(getScopedDiaryKey('AI_FU_MSG_SENT_LOG_24H'), JSON.stringify(store || {}));
    } catch (_) { }
  }

  function isMessageSentWithin24h(mob, msgKey) {
    const cleanM = sanitize10DigitMobile(mob);
    if (cleanM.length !== 10) return 0;
    const k = msgKey || getActiveFollowupMessageKey();
    const store = loadFuSent24hStore();
    const ts = Number(store?.[k]?.[cleanM]) || 0;
    if (ts && (Date.now() - ts) <= FU_MSG_24H_TTL_MS) return ts;
    return 0;
  }

  function recordFollowupMessageSent(mob, msgKey) {
    const cleanM = sanitize10DigitMobile(mob);
    if (cleanM.length !== 10) return;
    const k = msgKey || getActiveFollowupMessageKey();
    const store = loadFuSent24hStore();
    if (!store[k] || typeof store[k] !== 'object') store[k] = {};
    store[k][cleanM] = Date.now();
    saveFuSent24hStore(store);
  }

  function clearFollowupMessageSentHistory(msgKey) {
    const k = msgKey || getActiveFollowupMessageKey();
    const store = loadFuSent24hStore();
    if (store[k]) {
      delete store[k];
      saveFuSent24hStore(store);
    }
  }

  function hasMemberIncomeOrRetail(x) {
    if (!x) return false;
    return (Number(x.closed_net_payout) > 0) ||
      (Number(x.prev_closed_net_payout) > 0) ||
      (Number(x.retail_achieved) > 0) ||
      (Number(x.prev_retail_achieved) > 0) ||
      (Number(x.gen1_business_achieved) > 0) ||
      (Number(x.prev_gen1_achieved) > 0) ||
      (Number(x.achieved_amount) > 0 && Number(x.total_power_available) > 0) ||
      Number(x.achieved_amount) > 0 ||
      (Number(x.prev_team2_achieved) > 0);
  }

  function populateNetworkScopeDropdown(list) {
    const sel = document.getElementById('fuNetworkScopeSelect');
    if (!sel) return;
    const prevVal = sel.value || networkFollowupScope || 'all';
    const baseList = getLeaderScopedNetworkPool(list);
    sel.innerHTML = `
      <option value="all">All Team (${baseList.length})</option>
      <option value="g1">Direct G1 (${baseList.filter(x => x.is_g1).length})</option>
      <option value="team_1">Team 1 (${baseList.filter(x => x.root_side === 'team_1').length})</option>
      <option value="team_2">Team 2 (${baseList.filter(x => x.root_side === 'team_2').length})</option>
      <option value="no_target">Without Target (${baseList.filter(x => !(Number(x.target_amount) > 0)).length})</option>
      <option value="with_target">With Target (${baseList.filter(x => Number(x.target_amount) > 0).length})</option>
      <option value="target_pending">Incomplete Target (${baseList.filter(x => Number(x.target_amount) > 0 && Number(x.target_amount) > Number(x.achieved_amount)).length})</option>
      <option value="payout_achievers">Income (${baseList.filter(hasMemberIncomeOrRetail).length})</option>
    `;
    if (Array.from(sel.options).some(o => o.value === prevVal)) sel.value = prevVal;
    const oldSummary = document.getElementById('fuRetailG1SummaryBar');
    if (oldSummary && oldSummary.parentElement) oldSummary.parentElement.removeChild(oldSummary);
    renderPinnedLeaderLegBar();
  }

  function getLeaderScopedNetworkPool(rawList) {
    const list = Array.isArray(rawList) ? rawList : (Array.isArray(cachedNetworkFollowupList) ? cachedNetworkFollowupList : []);
    if (!pinnedLeaderMobile) return list;
    const lMob = sanitize10DigitMobile(pinnedLeaderMobile);
    const leg = pinnedLeaderLeg || 'all';
    return list.filter(x => {
      if (sanitize10DigitMobile(x.mobile) === lMob && leg === 'all') return true;
      const chain = Array.isArray(x.upline_chain) ? x.upline_chain : [];
      const hit = chain.find(c => sanitize10DigitMobile(c && c.mobile) === lMob);
      if (!hit) return false;
      if (leg === 'all') return true;
      return (hit.side || x.team_side) === leg;
    });
  }

  function renderPinnedLeaderLegBar() {
    const bar = document.getElementById('fuPinnedLeaderLegBar');
    if (!bar) return;
    if (!pinnedLeaderMobile) {
      bar.style.display = 'none';
      bar.innerHTML = '';
      return;
    }
    const leader = (Array.isArray(cachedNetworkFollowupList) ? cachedNetworkFollowupList : []).find(x => sanitize10DigitMobile(x.mobile) === pinnedLeaderMobile);
    const esc = (s) => String(s || '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
    const lName = esc(leader?.name || pinnedLeaderMobile);
    const lCid = leader?.cid ? ` (${esc(leader.cid)})` : '';
    const mkBtn = (k, lbl) => {
      const act = pinnedLeaderLeg === k;
      return `<button type="button" onclick="window.AarogyamETailer.pinNetworkLeader('${pinnedLeaderMobile}','${k}')"
        style="background:${act ? '#0284c7' : '#ffffff'};color:${act ? '#ffffff' : '#0f172a'};border:1px solid ${act ? '#0284c7' : '#94a3b8'};padding:4px 9px;border-radius:6px;font-size:0.74rem;font-weight:700;cursor:pointer;">${lbl}</button>`;
    };
    bar.style.display = 'flex';
    bar.innerHTML = `
      <div style="font-size:0.78rem;font-weight:800;color:#0f172a;">👤 लीडर: <span style="color:#0284c7;">${lName}${lCid}</span></div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
        ${mkBtn('all', 'पूरी टीम')}
        ${mkBtn('team_1', 'Team 1')}
        ${mkBtn('team_2', 'Team 2')}
        <button type="button" onclick="window.AarogyamETailer.pinNetworkLeader('')"
          style="background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5;padding:4px 8px;border-radius:6px;font-size:0.74rem;font-weight:700;cursor:pointer;">✕</button>
      </div>
    `;
  }

  function handleNetworkSearchInput(q) {
    networkSearchQuery = String(q || '').trim();
    const matchStrip = document.getElementById('fuLeaderMatchesStrip');
    if (matchStrip) {
      if (networkSearchQuery.length < 2 || pinnedLeaderMobile) {
        matchStrip.style.display = 'none';
        matchStrip.innerHTML = '';
      } else {
        const low = networkSearchQuery.toLowerCase();
        const dig = networkSearchQuery.replace(/\D/g, '');
        const hits = (Array.isArray(cachedNetworkFollowupList) ? cachedNetworkFollowupList : []).filter(x =>
          (x.name || '').toLowerCase().includes(low) ||
          (x.cid || '').toLowerCase().includes(low) ||
          (x.share_id || '').toLowerCase().includes(low) ||
          (dig.length >= 3 && String(x.mobile || '').includes(dig))
        ).slice(0, 5);
        if (hits.length > 0) {
          const esc = (s) => String(s || '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
          matchStrip.style.display = 'block';
          matchStrip.innerHTML = `
            <div style="background:#f8fafc;border:1px solid #93c5fd;border-radius:8px;padding:6px 8px;">
              <div style="font-size:0.72rem;font-weight:700;color:#1d4ed8;margin-bottom:4px;">👤 लीडर चुनकर उनकी Team 1 / Team 2 खोलें:</div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                ${hits.map(h => `
                  <button type="button" onclick="window.AarogyamETailer.pinNetworkLeader('${sanitize10DigitMobile(h.mobile)}','all')"
                    style="background:#ffffff;color:#0f172a;border:1px solid #0284c7;padding:4px 8px;border-radius:6px;font-size:0.74rem;font-weight:700;cursor:pointer;">
                    👤 ${esc(h.name)} ${h.cid ? `(${esc(h.cid)})` : ''} ➔
                  </button>
                `).join('')}
              </div>
            </div>
          `;
        } else {
          matchStrip.style.display = 'none';
          matchStrip.innerHTML = '';
        }
      }
    }
    hubCurrentQueueIndex = 0;
    followupCurrentPage = 1;
    renderDiaryFollowups();
    updateHubQueueProgressUI();
  }

  function handleUniversalFollowupSearch(q) {
    universalFollowupSearchQuery = String(q || '').trim();
    if (followupSourceMode === 'network') {
      handleNetworkSearchInput(universalFollowupSearchQuery);
      return;
    }
    followupCurrentPage = 1;
    hubCurrentQueueIndex = 0;
    renderDiaryFollowups();
    updateHubQueueProgressUI();
  }

  function clearUniversalFollowupSearch() {
    universalFollowupSearchQuery = '';
    const uInp = document.getElementById('fuUniversalSearchInput');
    if (uInp) uInp.value = '';
    if (followupSourceMode === 'network') {
      clearNetworkSearchAndLeader();
      return;
    }
    followupCurrentPage = 1;
    hubCurrentQueueIndex = 0;
    renderDiaryFollowups();
    updateHubQueueProgressUI();
  }

  function pinNetworkLeader(mob, leg) {
    pinnedLeaderMobile = sanitize10DigitMobile(mob || '');
    pinnedLeaderLeg = leg || 'all';
    const matchStrip = document.getElementById('fuLeaderMatchesStrip');
    if (matchStrip) {
      matchStrip.style.display = 'none';
      matchStrip.innerHTML = '';
    }
    if (pinnedLeaderMobile) {
      const uInp = document.getElementById('fuUniversalSearchInput');
      if (uInp) uInp.value = '';
      const inp = document.getElementById('fuNetworkSearchInput');
      if (inp) inp.value = '';
      universalFollowupSearchQuery = '';
      networkSearchQuery = '';
    }
    populateNetworkScopeDropdown(cachedNetworkFollowupList);
    selectedContactIds.clear();
    hubCurrentQueueIndex = 0;
    followupCurrentPage = 1;
    updateQueueBadge();
    renderDiaryFollowups();
    updateHubQueueProgressUI();
  }

  function clearNetworkSearchAndLeader() {
    universalFollowupSearchQuery = '';
    networkSearchQuery = '';
    pinnedLeaderMobile = '';
    pinnedLeaderLeg = 'all';
    const uInp = document.getElementById('fuUniversalSearchInput');
    if (uInp) uInp.value = '';
    const inp = document.getElementById('fuNetworkSearchInput');
    if (inp) inp.value = '';
    const matchStrip = document.getElementById('fuLeaderMatchesStrip');
    if (matchStrip) { matchStrip.style.display = 'none'; matchStrip.innerHTML = ''; }
    populateNetworkScopeDropdown(cachedNetworkFollowupList);
    hubCurrentQueueIndex = 0;
    followupCurrentPage = 1;
    renderDiaryFollowups();
    updateHubQueueProgressUI();
  }

  function getFilteredNetworkFollowupEntries() {
    const scope = String(networkFollowupScope || 'all');
    let pool = getLeaderScopedNetworkPool(cachedNetworkFollowupList);
    if (scope === 'g1') pool = pool.filter(x => x.is_g1);
    else if (scope === 'team_1') pool = pool.filter(x => x.root_side === 'team_1');
    else if (scope === 'team_2') pool = pool.filter(x => x.root_side === 'team_2');
    else if (scope === 'no_target') pool = pool.filter(x => !(Number(x.target_amount) > 0));
    else if (scope === 'with_target') pool = pool.filter(x => Number(x.target_amount) > 0);
    else if (scope === 'target_pending') pool = pool.filter(x => Number(x.target_amount) > 0 && Number(x.target_amount) > Number(x.achieved_amount));
    else if (scope === 'payout_achievers') pool = pool.filter(hasMemberIncomeOrRetail);

    if (networkSearchQuery && networkSearchQuery.length >= 1 && !pinnedLeaderMobile) {
      const low = networkSearchQuery.toLowerCase();
      const dig = networkSearchQuery.replace(/\D/g, '');
      pool = pool.filter(x =>
        (x.name || '').toLowerCase().includes(low) ||
        (x.cid || '').toLowerCase().includes(low) ||
        (x.share_id || '').toLowerCase().includes(low) ||
        (dig.length >= 2 && String(x.mobile || '').includes(dig))
      );
    }
    return pool;
  }

  async function setFollowupSourceMode(mode) {
    followupSourceMode = mode === 'network' ? 'network' : 'diary';
    const bD = document.getElementById('btnFuSourceDiary');
    const bN = document.getElementById('btnFuSourceNetwork');
    const netStrip = document.getElementById('fuNetworkControlsStrip');
    const netMsgModeWrap = document.getElementById('fuNetworkMsgModeWrap');
    const diaryWrap = document.getElementById('fuDiaryFiltersWrap');
    const diaryDateBar = document.getElementById('fuDiaryDateBar');
    if (bD && bN) {
      if (followupSourceMode === 'diary') {
        bD.style.cssText = 'padding:9px 8px; border-radius:8px; font-weight:800; font-size:0.88rem; cursor:pointer; background:#16a34a; color:#ffffff; border:none;';
        bN.style.cssText = 'padding:9px 8px; border-radius:8px; font-weight:800; font-size:0.88rem; cursor:pointer; background:rgba(255,255,255,0.08); color:#ffffff; border:1px solid rgba(255,255,255,0.22);';
      } else {
        bN.style.cssText = 'padding:9px 8px; border-radius:8px; font-weight:800; font-size:0.88rem; cursor:pointer; background:#0284c7; color:#ffffff; border:none;';
        bD.style.cssText = 'padding:9px 8px; border-radius:8px; font-weight:800; font-size:0.88rem; cursor:pointer; background:rgba(255,255,255,0.08); color:#ffffff; border:1px solid rgba(255,255,255,0.22);';
      }
    }
    if (netStrip) netStrip.style.display = followupSourceMode === 'network' ? 'block' : 'none';
    if (netMsgModeWrap) netMsgModeWrap.style.display = followupSourceMode === 'network' ? 'grid' : 'none';
    if (diaryWrap) diaryWrap.style.display = followupSourceMode === 'diary' ? 'block' : 'none';
    if (diaryDateBar) diaryDateBar.style.display = followupSourceMode === 'diary' ? 'flex' : 'none';

    const builderFields = document.getElementById('hubSubjectBuilderFields');
    if (builderFields) {
      builderFields.style.display = (followupSourceMode === 'network' && networkFollowupMsgMode !== 'general') ? 'none' : 'block';
    }
    if (followupSourceMode === 'network') {
      networkSearchQuery = universalFollowupSearchQuery || '';
    }

    selectedContactIds.clear();
    hubCurrentQueueIndex = 0;
    lastAlignedTargetId = null;
    followupCurrentPage = 1;
    updateQueueBadge();

    if (followupSourceMode === 'network' && cachedNetworkFollowupList.length === 0 && window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getNetworkMembersForFollowupAndTodo === 'function') {
      const wrap = document.getElementById('diaryFollowupList');
      if (wrap) wrap.innerHTML = '<div style="text-align:center; padding:22px; background:#f8fafc; color:#0f172a; border:1.5px solid #cbd5e1; border-radius:10px; font-weight:700;">Loading Network Team...</div>';
      try {
        cachedNetworkFollowupList = await window.AarogyamTeamNetwork.getNetworkMembersForFollowupAndTodo(false);
        populateNetworkScopeDropdown(cachedNetworkFollowupList);
      } catch (_) { cachedNetworkFollowupList = []; }
    } else if (followupSourceMode === 'network') {
      populateNetworkScopeDropdown(cachedNetworkFollowupList);
    }
    renderDiaryFollowups();
    updateHubQueueProgressUI();
  }

  function handleNetworkScopeChange(val) {
    networkFollowupScope = val || 'all';
    selectedContactIds.clear();
    hubCurrentQueueIndex = 0;
    lastAlignedTargetId = null;
    followupCurrentPage = 1;
    if (val === 'no_target') {
      setNetworkMessageMode('zero_target');
    } else if (val === 'payout_achievers') {
      setNetworkMessageMode('payout');
    }
    updateQueueBadge();
    renderDiaryFollowups();
    updateHubQueueProgressUI();
  }

  function setNetworkMessageMode(mode) {
    networkFollowupMsgMode = (mode === 'general' || mode === 'payout' || mode === 'zero_target') ? mode : 'reminder';
    const bR = document.getElementById('btnFuNetMsgReminder');
    const bG = document.getElementById('btnFuNetMsgGeneral');
    const bP = document.getElementById('btnFuNetMsgPayout');
    const bZ = document.getElementById('btnFuNetMsgZeroTarget');
    const builderFields = document.getElementById('hubSubjectBuilderFields');
    const activeStyle = 'background:#0f172a; color:#ffffff; border:1.5px solid #0f172a; padding:9px 8px; border-radius:9px; font-size:0.86rem; font-weight:800; cursor:pointer;';
    const idleStyle = 'background:#e0f2fe; color:#0f172a; border:1.5px solid #93c5fd; padding:9px 8px; border-radius:9px; font-size:0.86rem; font-weight:800; cursor:pointer;';
    if (bR) bR.style.cssText = networkFollowupMsgMode === 'reminder' ? activeStyle : idleStyle;
    if (bG) bG.style.cssText = networkFollowupMsgMode === 'general' ? activeStyle : idleStyle;
    if (bP) bP.style.cssText = networkFollowupMsgMode === 'payout' ? activeStyle : idleStyle;
    if (bZ) bZ.style.cssText = networkFollowupMsgMode === 'zero_target' ? activeStyle : idleStyle;
    if (builderFields) {
      builderFields.style.display = (followupSourceMode === 'network' && networkFollowupMsgMode !== 'general') ? 'none' : 'block';
    }
    if (followupSourceMode === 'network') {
      networkSearchQuery = universalFollowupSearchQuery || '';
    }
    hubCurrentQueueIndex = 0;
    lastAlignedTargetId = null;
    renderDiaryFollowups();
    updateHubQueueProgressUI();
  }

  function buildNetworkZeroTargetMsg(target, sName, sMob) {
    const t = target || {};
    const cidLbl = t.cid ? ` (${t.cid})` : '';
    const legLbl = t.root_side === 'team_2' ? 'Team 2 (Working)' : 'Team 1 (Power)';
    const pwrAvail = Math.max(0, Number(t.total_power_available) || ((Number(t.power_cf) || 0) + (Number(t.team1_achieved) || 0)));
    const shareId = getAppUserShareId();
    const tMob = sanitize10DigitMobile(t.mobile || '');
    const tCid = String(t.cid || '').trim().toUpperCase();
    const treeLink = (tMob.length === 10 && tCid)
      ? `https://aarogyamindia.online/pages/myteam-dairy.html?go=${encodeURIComponent(tCid)}.${tMob.slice(-4)}`
      : `https://aarogyamindia.online/pages/myteam-dairy.html?share_id=${encodeURIComponent(shareId || '')}`;
    return `🙏 *नमस्ते ${t.name || 'लीडर'} जी${cidLbl}!*\n\n⚡ *सिस्टम अलर्ट: आपका ऑटोमैटिक Lead Generation व डिजिटल सपोर्ट सिस्टम शुरू किया जा रहा है!*\n\n📊 *आपकी लाइव नेटवर्क स्थिति (${legLbl}):*\n• 💪 उपलब्ध Power बिज़नेस: *₹${pwrAvail.toLocaleString('en-IN')}*\n• 🎯 चालू साइकिल टारगेट: *₹0 (सेट करना बाकी)*\n\n🚀 *जल्द से जल्द अपना टारगेट क्यों सेट करें?*\n1️⃣ टारगेट सेट करते ही हमारा *Automatic Lead Generation System* व डिजिटल मार्केटिंग टूल्स आपके लिए सक्रिय हो जाते हैं।\n2️⃣ आपकी *₹${pwrAvail.toLocaleString('en-IN')}* Power पोजीशन का पूरा लाभ लेने के लिए सही टारगेट सेट होना जरूरी है ताकि मैचिंग व साइकिल पेआउट बन सके।\n\n👉 *अभी नीचे दिए लिंक पर क्लिक करके अपनी लाइव Power देखें और अपना साइकिल टारगेट सेट करें:*\n${treeLink}\n\n— *${sName || 'NetSurf डिजिटल लीडर'}* (${sMob || ''})`;
  }

  function buildNetworkPayoutCongratsMsg(target, sName, sMob) {
    const t = target || {};
    const cidLbl = t.cid ? ` (${t.cid})` : '';
    const legLbl = t.root_side === 'team_2' ? 'Team 2 (Working)' : 'Team 1 (Power)';
    const tn = window.AarogyamTeamNetwork;
    const calcFn = tn && typeof tn.calcCyclePayoutSummary === 'function' ? tn.calcCyclePayoutSummary : null;

    const liveHasData = (Number(t.closed_net_payout) > 0) || (Number(t.achieved_amount) > 0) || (Number(t.retail_achieved) > 0) || (Number(t.gen1_business_achieved) > 0);
    const usePrev = !liveHasData && (
      (Number(t.prev_closed_net_payout) > 0) ||
      (Number(t.prev_retail_achieved) > 0) ||
      (Number(t.prev_team2_achieved) > 0) ||
      (Number(t.prev_gen1_achieved) > 0)
    );

    const t1Ach = usePrev ? (Number(t.prev_team1_achieved) || 0) : (Number(t.team1_achieved) || 0);
    const t2Ach = usePrev ? (Number(t.prev_team2_achieved) || 0) : (Number(t.achieved_amount) || Number(t.team2_achieved) || 0);
    const g1Ach = usePrev ? (Number(t.prev_gen1_achieved) || 0) : (Number(t.gen1_business_achieved) || 0);
    const retAmt = Math.max(0, usePrev ? (Number(t.prev_retail_achieved) || 0) : (Number(t.retail_achieved) || 0));
    const retTargetAmt = Math.max(0, Number(t.retail_target) || 0);
    const retPct = getRetailPctForWeek(retAmt);
    const retIncome = Math.round((retAmt * retPct) / 100);

    const pRow = {
      member_mobile: t.mobile || '',
      power_carry_forward: usePrev ? 0 : (Number(t.power_cf) || 0),
      team1_achieved: t1Ach,
      team2_achieved: t2Ach,
      gen1_business_achieved: g1Ach,
      consumer_achieved: retAmt,
      previous_total_income: Number(t.previous_total_income) || 0
    };
    const pSum = calcFn ? calcFn(pRow) : { matched: Math.min(pRow.power_carry_forward + t1Ach, t2Ach), netCyclePayout: 0 };
    const closedNet = usePrev ? (Number(t.prev_closed_net_payout) || 0) : (Number(t.closed_net_payout) || 0);
    const closedMatched = usePrev ? (Number(t.prev_closed_matched_amount) || 0) : (Number(t.closed_matched_amount) || 0);
    const netPay = closedNet > 0 ? closedNet : (Number(pSum.netCyclePayout) || 0);
    const matchedAmt = closedMatched > 0 ? closedMatched : (Number(pSum.matched) || 0);

    const isClosedView = usePrev ? Boolean(t.prev_is_closed || closedNet > 0) : Boolean(t.is_closed);
    const cycTag = usePrev && t.prev_cycle_key ? ` (${t.prev_cycle_key})` : '';
    const statusHead = isClosedView ? `Closed Cycle Verified Payout${cycTag}` : 'Active Cycle Estimated Income';
    const grace = getCycleGracePeriodInfo();
    const graceNote = (!isClosedView && grace.isGrace) ? `\nNote: Cycle closing grace period is active.` : '';

    const retailLine = retIncome > 0
      ? `\n- Weekly Retail Commission (${retPct}% on Rs.${retAmt.toLocaleString('en-IN')}): *Rs.${retIncome.toLocaleString('en-IN')}* (Separate weekly Friday-to-Friday payout)`
      : (retTargetAmt > 0 ? `\n- Weekly Retail Target: *Rs.${retTargetAmt.toLocaleString('en-IN')}* (Achieved: Rs.${retAmt.toLocaleString('en-IN')})` : '');

    return `Congratulations *${t.name || 'Leader'}*${cidLbl}!\n\n*NetSurf Income Summary (${legLbl} — ${statusHead}):*\n- Team 1 (Power): *Rs.${t1Ach.toLocaleString('en-IN')}*\n- Team 2 (Working): *Rs.${t2Ach.toLocaleString('en-IN')}*\n- Matched Business: *Rs.${matchedAmt.toLocaleString('en-IN')}*\n- G1 Business: *Rs.${g1Ach.toLocaleString('en-IN')}*\n- *Net Cycle Payout:* *Rs.${netPay.toLocaleString('en-IN')}*${retailLine}${graceNote}\n\n*Settlement Note:* Standard TDS and Admin Charge apply on gross cycle income. Net cycle payout is transferred to your bank account via NEFT around 7 working days after closing.\n\nKeep growing and leading your team!\n— *${sName || 'Team Leader'}* (${sMob || ''})`;
  }

  function openNetworkCardWhatsApp(mob) {
    const cleanM = sanitize10DigitMobile(mob);
    if (cleanM.length !== 10) return;
    const msgKey = getActiveFollowupMessageKey();
    const sentTs = isMessageSentWithin24h(cleanM, msgKey);
    const hit = (Array.isArray(cachedNetworkFollowupList) ? cachedNetworkFollowupList : []).find(x => sanitize10DigitMobile(x.mobile) === cleanM);
    if (sentTs > 0 && !confirm(`⚠️ ${hit?.name || cleanM} को यह संदेश पिछले 24 घंटे में (${new Date(sentTs).toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' })}) भेजा जा चुका है।\n\nक्या आप फिर भी दोबारा भेजना चाहते हैं?`)) {
      return;
    }
    if (followupSourceMode === 'network' && networkFollowupMsgMode === 'payout') {
      const sName = getUserDisplayName();
      const sMob = getUserMobile();
      const msg = buildNetworkPayoutCongratsMsg(hit || { mobile: cleanM, name: cleanM }, sName, sMob);
      window.open(`https://api.whatsapp.com/send?phone=91${cleanM}&text=${encodeURIComponent(msg)}`, '_blank');
    } else if (followupSourceMode === 'network' && networkFollowupMsgMode === 'zero_target') {
      const sName = getUserDisplayName();
      const sMob = getUserMobile();
      const msg = buildNetworkZeroTargetMsg(hit || { mobile: cleanM, name: cleanM }, sName, sMob);
      window.open(`https://api.whatsapp.com/send?phone=91${cleanM}&text=${encodeURIComponent(msg)}`, '_blank');
    } else if (followupSourceMode === 'network' && networkFollowupMsgMode === 'general') {
      const idx = (Array.isArray(cachedNetworkFollowupList) ? cachedNetworkFollowupList : []).findIndex(x => sanitize10DigitMobile(x.mobile) === cleanM);
      if (idx >= 0) {
        const sName = getUserDisplayName();
        const sMob = getUserMobile();
        const shareId = getAppUserShareId();
        const mainSubj = document.getElementById('hubMainSubjectSelect')?.value || 'crop_doctor';
        const subId = document.getElementById('hubSubItemSelect')?.value;
        const items = hubCatalogData[mainSubj] || [];
        const item = items.find(i => i.id === subId) || items[0] || {};
        const baseUrl = item.link || 'https://aarogyamindia.online';
        const sep = baseUrl.includes('?') ? '&' : '?';
        const link = baseUrl + sep + 'share_id=' + encodeURIComponent(shareId);
        const msg = `🙏 *नमस्ते ${hit?.name || 'साथी'} जी!*\n\n${item.title || 'NetSurf विशेष जानकारी'}\n👉 ${link}\n\n— *${sName}* (${sMob})`;
        window.open(`https://api.whatsapp.com/send?phone=91${cleanM}&text=${encodeURIComponent(msg)}`, '_blank');
      }
    } else if (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.sendMemberTargetWhatsApp === 'function') {
      window.AarogyamTeamNetwork.sendMemberTargetWhatsApp(cleanM);
    } else {
      window.open(`https://wa.me/91${cleanM}`, '_blank');
    }
    recordFollowupMessageSent(cleanM, msgKey);
    incrementTodayActionCount('wa');
    renderDiaryFollowups();
    updateHubQueueProgressUI();
  }

  function renderDiaryFollowups() {
    const wrap = document.getElementById('diaryFollowupList');
    if (!wrap) return;
    const activeMsgKey = getActiveFollowupMessageKey();

    if (followupSourceMode === 'network') {
      const netEntries = getFilteredNetworkFollowupEntries();
      const totalFiltered = netEntries.length;
      const totalPages = Math.ceil(totalFiltered / followupPageSize) || 1;
      if (followupCurrentPage > totalPages) followupCurrentPage = totalPages;
      if (followupCurrentPage < 1) followupCurrentPage = 1;
      if (totalFiltered === 0) {
        wrap.innerHTML = '<div style="text-align:center; padding:24px; color:#475569; font-size:0.92rem; font-weight:700; background:#f8fafc; border:1.5px dashed #94a3b8; border-radius:10px;">🌳 इस नेटवर्क फ़िल्टर में कोई टीम साथी नहीं मिला।</div>';
        renderFollowupPagination(0, 1, 1);
        return;
      }
      const startIdx = (followupCurrentPage - 1) * followupPageSize;
      const paged = netEntries.slice(startIdx, startIdx + followupPageSize);
      wrap.innerHTML = paged.map(e => {
        const isSelected = selectedContactIds.has(e.id);
        const sent24hTs = isMessageSentWithin24h(e.mobile, activeMsgKey);
        const legBadge = e.root_side === 'team_2'
          ? '<span style="background:#dbeafe;color:#1e40af;font-size:0.70rem;padding:2px 7px;border-radius:6px;font-weight:700;">⚡ Team 2</span>'
          : '<span style="background:#fef3c7;color:#92400e;font-size:0.70rem;padding:2px 7px;border-radius:6px;font-weight:700;">💪 Team 1</span>';
        const logs = Array.isArray(e.activity_log) ? e.activity_log : [];
        const lastLog = logs[0] || null;
        const pwrAvail = Math.max(0, Number(e.total_power_available) || ((Number(e.power_cf) || 0) + (Number(e.team1_achieved) || 0)));
        return `
          <div class="followup-item-card" style="background:rgba(255,255,255,0.96); border:1.5px solid #0f172a; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; padding:12px; border-radius:10px; margin-bottom:8px;">
            <div style="display:flex; align-items:flex-start; gap:10px; flex:1; min-width:220px;">
              <input type="checkbox" class="diary-contact-checkbox" data-id="${e.id}" ${isSelected ? 'checked' : ''} onchange="window.AarogyamETailer.toggleContactSelect('${e.id}', this.checked)" style="width:20px; height:20px; cursor:pointer; margin-top:3px; accent-color:#0284c7;">
              <div>
                <div style="display:flex; align-items:center; gap:6px; margin-bottom:4px; flex-wrap:wrap;">
                  <span style="font-weight:800; font-size:0.98rem; color:#0f172a;">${e.name}</span>
                  ${legBadge}
                  ${e.is_g1 ? '<span style="background:#dcfce7;color:#15803d;font-size:0.70rem;font-weight:700;padding:2px 7px;border-radius:6px;">🌱 Direct G1</span>' : ''}
                  ${e.cid ? `<span style="background:#eff6ff;color:#1d4ed8;font-size:0.72rem;font-weight:700;padding:2px 8px;border-radius:6px;">💼 ${e.cid}</span>` : ''}
                  ${e.is_frozen ? '<span style="background:#fef2f2;color:#b91c1c;font-size:0.70rem;font-weight:700;padding:2px 6px;border-radius:6px;">🔒 Frozen</span>' : ''}
                  ${sent24hTs > 0 ? '<span style="background:#dcfce7;color:#15803d;font-size:0.70rem;font-weight:700;padding:2px 7px;border-radius:6px;border:1px solid #86efac;">✅ भेजा गया (24h)</span>' : ''}
                </div>
                <div style="font-size:0.78rem; color:#0f172a; font-weight:700;">
                  📱 <span style="color:#0052cc;font-weight:800;">${e.mobile}</span> • L${e.depth} • 🎯 टीम: ₹${(e.target_amount || 0).toLocaleString('hi-IN')} • 🏆 ₹${(e.achieved_amount || 0).toLocaleString('hi-IN')}${(e.retail_target > 0 || e.retail_achieved > 0 || e.prev_retail_achieved > 0) ? ` • 🛍️ Retail T: ₹${(e.retail_target || 0).toLocaleString('hi-IN')} / A: ₹${((e.retail_achieved > 0 ? e.retail_achieved : e.prev_retail_achieved) || 0).toLocaleString('en-IN')}` : ''}${(e.closed_net_payout > 0 || e.prev_closed_net_payout > 0) ? ` • 💰 Payout: ₹${((e.closed_net_payout > 0 ? e.closed_net_payout : e.prev_closed_net_payout) || 0).toLocaleString('en-IN')}` : ''}${pwrAvail > 0 ? ` • ⚡ पावर: ₹${pwrAvail.toLocaleString('hi-IN')}` : ''}
                </div>
                ${lastLog ? `<div style="font-size:0.74rem;color:#334155;font-weight:600;margin-top:4px;background:#f8fafc;padding:4px 8px;border-radius:6px;border-left:3px solid #0052cc;">📜 ${lastLog.remark || 'संपर्क अपडेट'}${e.next_followup_date ? ` • ⏰ अगली: ${e.next_followup_date}` : ''}</div>` : ''}
              </div>
            </div>
            ${buildUnifiedCardActionBar({
              contactId: 'net_' + e.mobile,
              mobile: e.mobile,
              historyCount: logs.length,
              waJs: `window.AarogyamETailer.openNetworkCardWhatsApp('${e.mobile}')`
            })}
          </div>
        `;
      }).join('');
      renderFollowupPagination(totalFiltered, followupCurrentPage, totalPages);
      return;
    }

    // Ensure custom filters dropdown is populated
    try { populateCustomFilterDropdowns(); } catch (_) { }

    // STRICT: Only load pure Consumer/Survey contacts (Joined Team members belong strictly in Network mode — zero split!)
    const hiddenSet = getHiddenMobilesSet();
    const netMobSet = new Set(
      ((window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getAllLoadedNetworkNodes === 'function')
        ? window.AarogyamTeamNetwork.getAllLoadedNetworkNodes()
        : []).map(n => sanitize10DigitMobile(n.member_mobile)).filter(m => m.length === 10)
    );
    let entries = getLocalDiaryEntries().filter(e => {
      const m = sanitize10DigitMobile(e.mobile || '');
      if (hiddenSet.has(m) || hiddenSet.has(e.id)) return false;
      if (e.cross_line_locked === true && !(m.length === 10 && netMobSet.has(m))) return true; // Cross-line contacts stay in Side Diary purely for Follow-up (target locked)
      const isDirectRefLead = Boolean(e.is_referral_lead || e.custom_filter === 'aarogyam_active' || e.custom_filter === 'aarogyam_inactive');
      if (isDirectRefLead && !e.is_network_member && !(m.length === 10 && netMobSet.has(m))) return true;
      if (e.is_network_member || e.is_side_diary || e.promoted_to_team || e.type === 'team' || (m.length === 10 && netMobSet.has(m))) return false;
      return true;
    });
    // Update live Active vs Inactive counter labels inside unified Select Audience dropdown
    try {
      const actCnt = entries.filter(x => Boolean(x.is_active === true || x.is_active === 'true' || x.role === 'admin' || x.membership_level === 'vip' || (x.custom_filter && x.custom_filter.includes('aarogyam_active')))).length;
      const inactCnt = entries.filter(x => {
        const isActB = Boolean(x.is_active === true || x.is_active === 'true' || x.role === 'admin' || x.membership_level === 'vip' || (x.custom_filter && x.custom_filter.includes('aarogyam_active')));
        if (isActB) return false;
        return Boolean(x.is_referral_lead || x.custom_filter === 'aarogyam_inactive' || x.source === 'referral_link' || String(x.source || '').toLowerCase().includes('free_lead_form'));
      }).length;
      const noteEl = document.getElementById('fuAudienceCountsNote');
      if (noteEl) noteEl.textContent = `कुल ${entries.length} • 🟢 ${actCnt} • ⚪ ${inactCnt}`;
      const catSel = document.getElementById('fuFilterCategory');
      if (catSel && catSel.options) {
        const optAll = catSel.querySelector('option[value="all"]');
        const optAct = catSel.querySelector('option[value="aarogyam_active"]');
        const optInact = catSel.querySelector('option[value="aarogyam_inactive"]');
        if (optAll) optAll.textContent = `All Contacts (${entries.length})`;
        if (optAct) optAct.textContent = `🟢 Active (Share ID रेफ़रल) (${actCnt})`;
        if (optInact) optInact.textContent = `⚪ Inactive (Share ID रेफ़रल) (${inactCnt})`;
      }
    } catch (_) { }
    if (!entries || entries.length === 0) {
      wrap.innerHTML = '<div style="text-align:center; padding:25px; color:#475569; font-size:0.95rem; font-weight:800; background:#f8fafc; border:2px dashed #94a3b8; border-radius:10px;">📭 कोई डायरी फॉलो-अप प्रविष्टि उपलब्ध नहीं है। ऊपर "सरल एंट्री" से किसान या साथी जोड़ें!</div>';
      renderFollowupPagination(0, 1, 1);
      return;
    }

    // Apply Multi-Filters (Category, Subject, Status, Date)
    entries = filterFollowupEntries(entries);

    const totalFiltered = entries.length;
    const totalPages = Math.ceil(totalFiltered / followupPageSize) || 1;
    if (followupCurrentPage > totalPages) followupCurrentPage = totalPages;
    if (followupCurrentPage < 1) followupCurrentPage = 1;

    if (totalFiltered === 0) {
      wrap.innerHTML = '<div style="text-align:center; padding:25px; color:#475569; font-size:0.95rem; font-weight:800; background:#f8fafc; border:2px dashed #94a3b8; border-radius:10px;">इस फ़िल्टर या चुनी गई तारीख में कोई फॉलो-अप नहीं मिला।</div>';
      renderFollowupPagination(0, 1, 1);
      return;
    }

    const startIdx = (followupCurrentPage - 1) * followupPageSize;
    const pagedEntries = entries.slice(startIdx, startIdx + followupPageSize);

    wrap.innerHTML = pagedEntries.map(e => {
      const isDone = !!e.followup_done;
      const dueAmt = Number(e.due_amount) || 0;
      const isSelected = selectedContactIds.has(e.id);
      const sent24hTs = isMessageSentWithin24h(e.mobile, activeMsgKey);
      const isMemberActive = Boolean(e.is_active === true || e.is_active === 'true' || e.role === 'admin' || e.membership_level === 'vip');

      // Determine badge
      let typeBadge = '';
      const cleanCardMob = sanitize10DigitMobile(e.mobile || '');
      if (e.cross_line_locked && !(cleanCardMob.length === 10 && netMobSet.has(cleanCardMob))) {
        const upLabel = String(e.locked_upline_name || e.locked_upline_cid || 'Cross-Line').replace(/[<>&"]/g, c => ({ '<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;' }[c]));
        typeBadge = `<span style="background:#fff1f2 !important; color:#be123c !important; font-size:0.72rem !important; padding:3px 8px; border-radius:6px; font-weight:900 !important; border:1.5px solid #fda4af !important;">🔒 अन्य टीम (${upLabel}) • केवल फ़ॉलो-अप (टारगेट लॉक)</span>`;
      } else if (e.type === 'customer') {
        const isRefC = Boolean(e.is_referral_lead || e.custom_filter === 'aarogyam_active' || e.custom_filter === 'aarogyam_inactive' || e.share_id);
        const refStBadge = isRefC
          ? (isMemberActive
            ? ' <span style="background:#f0fdf4 !important; color:#16a34a !important; font-size:0.70rem !important; font-weight:900 !important; padding:2px 6px; border-radius:4px; border:1px solid #16a34a !important;">🟢 एक्टिव</span>'
            : ' <span style="background:#fef2f2 !important; color:#991b1b !important; font-size:0.70rem !important; font-weight:900 !important; padding:2px 6px; border-radius:4px; border:1px solid #fca5a5 !important;">⚪ इनएक्टिव</span>')
          : '';
        const lblC = isRefC ? '🔗 Share ID रेफ़रल' : '🌾 किसान ग्राहक';
        typeBadge = `<span style="background:#f0fdf4 !important; color:#16a34a !important; font-size:0.72rem !important; padding:3px 8px; border-radius:6px; font-weight:900 !important; border:1.5px solid #16a34a !important;">${lblC}</span>${refStBadge}`;
      } else if (e.type === 'autoship' || e.is_autoship) {
        typeBadge = `<span style="background:#fef3c7 !important; color:#92400e !important; font-size:0.72rem !important; padding:3px 8px; border-radius:6px; font-weight:900 !important; border:1.5px solid #fde68a !important;">🎁 ऑटो कंज्यूमर (AC) (${e.autoship_month || 1}/6)</span>`;
      } else {
        const statusMap = {
          prospect: '1️⃣ नया प्रोस्पेक्ट',
          joined: '2️⃣ नया जॉइन हुआ',
          active: '3️⃣ सक्रिय साथी',
          core: '4️⃣ कोर लीडर'
        };
        const activeBadge = isMemberActive
          ? '<span style="background:#f0fdf4 !important; color:#16a34a !important; font-size:0.70rem !important; font-weight:900 !important; padding:2px 6px; border-radius:4px; border:1px solid #16a34a !important;">🟢 एक्टिव</span>'
          : '<span style="background:#f1f5f9 !important; color:#475569 !important; font-size:0.70rem !important; font-weight:900 !important; padding:2px 6px; border-radius:4px; border:1px solid #94a3b8 !important;">⚪ इनएक्टिव</span>';

        typeBadge = `<span style="background:#eff6ff !important; color:#1d4ed8 !important; font-size:0.72rem !important; padding:3px 8px; border-radius:6px; font-weight:900 !important; border:1.5px solid #bfdbfe !important;">${statusMap[e.team_status] || '👥 टीम साथी'}</span> ${activeBadge}`;
      }

      const shareId = e.aarogyam_id || e.share_id || '';
      const netsurfId = e.netsurf_id || '';

      return `
        <div class="followup-item-card" style="background:#ffffff; border:2px solid #000000; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; padding:12px; border-radius:10px; margin-bottom:8px; box-shadow:0 2px 6px rgba(0,0,0,0.06);">
          <div style="display:flex; align-items:flex-start; gap:10px; flex:1; min-width:220px;">
            <input type="checkbox" class="diary-contact-checkbox" data-id="${e.id}" ${isSelected ? 'checked' : ''} onchange="window.AarogyamETailer.toggleContactSelect('${e.id}', this.checked)" style="width:20px; height:20px; cursor:pointer; margin-top:3px; accent-color:#16a34a;">
            <div>
              <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px; flex-wrap:wrap;">
                <span style="font-weight:900; font-size:1.02rem; color:#000000 !important;">${e.name}</span>
                ${typeBadge}
                ${(e.type === 'team' || e.aarogyam_id) ? `<span style="background:#eff6ff; color:#1d4ed8; font-size:0.72rem; font-weight:900; padding:2px 8px; border-radius:6px; border:1px solid #bfdbfe;">🆔 आरोग्यम ID: ${ensureAarogyamTeamId(e)}</span>` : ''}
                ${(e.netsurf_id || e.company_id) ? `<span style="background:#fef3c7; color:#92400e; font-size:0.72rem; font-weight:900; padding:2px 8px; border-radius:6px; border:1px solid #fde68a;">💼 नेटसर्फ ID: ${e.netsurf_id || e.company_id}</span>` : ''}
                ${isDone ? '<span style="background:#dcfce7; color:#15803d; font-size:0.70rem; padding:2px 8px; border-radius:6px; font-weight:700; border:1px solid #86efac;">✔️ संपर्क पूरा</span>' : ''}
                ${sent24hTs > 0 ? '<span style="background:#dbeafe; color:#1e40af; font-size:0.70rem; padding:2px 8px; border-radius:6px; font-weight:700; border:1px solid #93c5fd;">✅ भेजा गया (24h)</span>' : ''}
              </div>
              <div style="font-size:0.80rem; color:#000000 !important; font-weight:800;">
                📍 <strong>${e.place || 'क्षेत्र दर्ज नहीं'}</strong> • 📱 <span style="color:#0052cc !important; font-weight:900;">${e.mobile}</span>
                ${e.crop_name ? ` • 🌱 फसल: <span style="color:#15803d; font-weight:800;">${e.crop_name}</span>` : ''}
                ${e.need ? ` • 🎯 विषय: <span style="color:#b45309; font-weight:800;">${e.need}</span>` : ''}
              </div>
            </div>
          </div>
          ${buildUnifiedCardActionBar({
            contactId: e.id,
            mobile: e.mobile,
            historyCount: Array.isArray(e.activity_log) ? e.activity_log.length : 0,
            waJs: `window.AarogyamETailer.openUnifiedCardWhatsApp('${e.id}', '${e.mobile || ''}')`
          })}
        </div>
      `;
    }).join('');

    renderFollowupPagination(totalFiltered, followupCurrentPage, totalPages);
  }

  function markFollowupDone(id) {
    let entries = getLocalDiaryEntries();
    entries.forEach(e => {
      if (e.id === id) {
        e.followup_done = !e.followup_done;
      }
    });
    saveLocalDiaryEntries(entries);
    renderDiaryFollowups();
    updateDiaryHeroLevel();
    renderGrowthProjection();
    showToast('फॉलो-अप स्थिति अपडेट हुई! 🎯 (+10 पॉइंट्स)', 'success');
  }

  // AC Radar Targets (Per-User Scoped + Cloud Backup Ready)
  function getRadarTargets() {
    try {
      const mob = getUserMobile();
      const now = new Date();
      const yr = now.getFullYear();
      const mo = String(now.getMonth() + 1).padStart(2, '0');
      const lastDay = new Date(yr, now.getMonth() + 1, 0).getDate();
      const def = {
        startDate: `${yr}-${mo}-01`,
        endDate: `${yr}-${mo}-${String(lastDay).padStart(2, '0')}`,
        salesTarget: 0,
        salesAchieved: 0,
        teamTarget: 0,
        callTarget: 0,
        waTarget: 0,
        smsTarget: 0,
        khataTarget: 0
      };
      const scopedKey = getScopedDiaryKey('SMART_ETAILER_RADAR_TARGETS');
      let saved = JSON.parse(localStorage.getItem(scopedKey) || 'null');
      if (!saved) {
        const legacy = JSON.parse(localStorage.getItem('SMART_ETAILER_RADAR_TARGETS') || 'null');
        if (legacy && (!legacy.ownerMobile || !mob || legacy.ownerMobile === mob)) {
          saved = legacy;
        }
      }
      return { ...def, ...(saved || {}) };
    } catch (_) {
      return {
        startDate: '',
        endDate: '',
        salesTarget: 0,
        salesAchieved: 0,
        teamTarget: 0,
        callTarget: 0,
        waTarget: 0,
        smsTarget: 0,
        khataTarget: 0
      };
    }
  }

  function saveRadarTargets(t, silent) {
    try {
      const mob = getUserMobile();
      const payload = Object.assign({}, t || {}, {
        ownerMobile: mob || '',
        updatedAt: new Date().toISOString()
      });
      localStorage.setItem(getScopedDiaryKey('SMART_ETAILER_RADAR_TARGETS'), JSON.stringify(payload));
      syncRadarTargetsToVaultAsync(payload);
      renderGrowthProjection();
      if (!silent && typeof showToast === 'function') showToast('🎯 नया मासिक लक्ष्य सुरक्षित हुआ!', 'success');
    } catch (_) { }
  }

  function getNetworkMemberWorkingTarget(row) {
    const network = window.AarogyamTeamNetwork;
    if (network && typeof network.getTeamOnlyTargetAmount === 'function') {
      return network.getTeamOnlyTargetAmount(row);
    }
    return (Number(row?.self_target) || 0)
      + (Number(row?.team2_target) || 0);
  }

  function getNetworkMemberWorkingAchievement(row) {
    const network = window.AarogyamTeamNetwork;
    if (network && typeof network.getTeamOnlyAchievementAmount === 'function') {
      return network.getTeamOnlyAchievementAmount(row);
    }
    return (Number(row?.self_achieved) || 0)
      + (Number(row?.team2_achieved) || 0);
  }

  function openRadarTargetModal() {
    const modal = document.getElementById('radarTargetModal');
    if (!modal) return;
    const t = getRadarTargets();
    const cloudSnap = window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getLatestSnapshot === 'function'
      ? window.AarogyamTeamNetwork.getLatestSnapshot() : null;
    const st = (cloudSnap && cloudSnap.self_target) || {};
    const isFrozen = Boolean(st.is_frozen);
    const meta = (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getActiveCycleMeta === 'function')
      ? window.AarogyamTeamNetwork.getActiveCycleMeta()
      : { startDate: '', endDate: '' };
    const cloudTeam2WatchTarget = Number(st.team2_watch_target) || Number(st.team2_target) || 0;
    const cloudWorkingT = Math.max(
      (Number(st.self_target) || 0) + (Number(st.consumer_target) || 0) + cloudTeam2WatchTarget,
      Number(st.assigned_by_upline_target) || 0
    );
    const frozenMinTarget = isFrozen ? Math.max(cloudWorkingT, Number(t.salesTarget) || 0) : 0;

    if (document.getElementById('radarStartDate')) document.getElementById('radarStartDate').value = t.startDate || meta.startDate || '';
    if (document.getElementById('radarEndDate')) document.getElementById('radarEndDate').value = t.endDate || meta.endDate || '';
    if (document.getElementById('radarSalesTarget')) {
      const targetVal = Math.max(cloudWorkingT, Number(t.salesTarget) || 0, frozenMinTarget);
      document.getElementById('radarSalesTarget').value = targetVal > 0 ? targetVal : '';
      document.getElementById('radarSalesTarget').setAttribute('data-frozen-min', String(frozenMinTarget));
    }
    if (document.getElementById('radarSalesAchieved')) {
      const achVal = Number(st.self_achieved) || Number(t.salesAchieved) || 0;
      document.getElementById('radarSalesAchieved').value = achVal > 0 ? achVal : '';
    }
    if (document.getElementById('radarRetailTarget')) {
      const uRet = getUnifiedRadarMetrics(getLocalDiaryEntries());
      const retT = Math.max(Number(st.consumer_target) || 0, Number(t.retailTarget) || 0, Number(uRet.retailTarget) || 0);
      document.getElementById('radarRetailTarget').value = retT > 0 ? retT : '';
    }
    if (document.getElementById('radarRetailAchieved')) {
      const uRet = getUnifiedRadarMetrics(getLocalDiaryEntries());
      const retA = Math.max(Number(st.consumer_achieved) || 0, Number(t.retailAchieved) || 0, Number(uRet.retailAchieved) || 0);
      document.getElementById('radarRetailAchieved').value = retA > 0 ? retA : '';
    }
    if (document.getElementById('radarG1Target')) {
      const g1T = Math.max(Number(st.gen1_business_target) || 0, Number(t.g1Target) || 0);
      document.getElementById('radarG1Target').value = g1T > 0 ? g1T : '';
    }
    if (document.getElementById('radarTeam2PlanTarget')) {
      const t2Plan = Number(st.team2_watch_target) || Number(st.team2_target) || 0;
      document.getElementById('radarTeam2PlanTarget').value = t2Plan > 0 ? t2Plan : '';
    }
    if (document.getElementById('radarPowerLegPlanNote')) {
      const t1T = Number(st.team1_target) || 0;
      const t1A = Number(st.team1_achieved) || 0;
      document.getElementById('radarPowerLegPlanNote').innerHTML =
        t1T > 0 || t1A > 0
          ? `ℹ️ Retail आपके कंज्यूमर/G1 में जुड़ेगा और Watch केवल Retail + Self + Team 2 से चलेगी। <span style="color:#b45309;">(💪 Power Team 1: लक्ष्य ₹${t1T.toLocaleString('hi-IN')} • अचीव ₹${t1A.toLocaleString('hi-IN')} — अलग से)</span>`
          : 'ℹ️ Retail आपके कंज्यूमर/G1 में जुड़ेगा और मुख्य Watch केवल Retail + Self + Team 2 (Working) से चलेगी।';
    }
    if (document.getElementById('radarTeamTarget')) document.getElementById('radarTeamTarget').value = t.teamTarget || '';
    if (document.getElementById('radarCallTarget')) document.getElementById('radarCallTarget').value = t.callTarget || '';
    if (document.getElementById('radarWaTarget')) document.getElementById('radarWaTarget').value = t.waTarget || '';
    if (document.getElementById('radarSmsTarget')) document.getElementById('radarSmsTarget').value = t.smsTarget || '';
    if (document.getElementById('radarKhataTarget')) document.getElementById('radarKhataTarget').value = t.khataTarget || '';
    const freezeNote = document.getElementById('radarFreezeStatusNote');
    const freezeChk = document.getElementById('radarConfirmFreezeCheck');
    if (freezeNote) {
      freezeNote.style.display = isFrozen ? 'block' : 'none';
      freezeNote.textContent = `🔒 आपका लक्ष्य (₹${frozenMinTarget.toLocaleString('hi-IN')}) फ़्रीज़ है — आप केवल बढ़ा सकते हैं, कम नहीं कर सकते। Unfreeze केवल Admin कर सकते हैं।`;
    }
    if (freezeChk) {
      freezeChk.checked = isFrozen;
      freezeChk.disabled = isFrozen;
    }
    modal.style.removeProperty('display');
    modal.style.setProperty('display', 'flex', 'important');
  }

  function recalcRadarMasterTargetPreview() {
    const cleanNum = (val) => Number(String(val || '').replace(/[^0-9.]/g, '')) || 0;
    const retT = cleanNum(document.getElementById('radarRetailTarget')?.value);
    const t2T = cleanNum(document.getElementById('radarTeam2PlanTarget')?.value);
    const salesEl = document.getElementById('radarSalesTarget');
    if (salesEl) {
      const curSales = cleanNum(salesEl.value);
      const minCombined = retT + t2T;
      if (minCombined > curSales) {
        salesEl.value = String(minCombined);
      }
    }
  }

  function closeRadarTargetModal() {
    const modal = document.getElementById('radarTargetModal');
    if (modal) {
      modal.style.removeProperty('display');
      modal.style.setProperty('display', 'none', 'important');
    }
  }

  async function saveRadarTargetModal(e) {
    if (e && e.preventDefault) e.preventDefault();
    const cleanNum = (val, def = 0) => {
      const n = Number(String(val || '').replace(/[^0-9.]/g, ''));
      return (!isNaN(n) && n > 0) ? n : def;
    };
    const targetInput = document.getElementById('radarSalesTarget');
    const frozenMin = Number(targetInput?.getAttribute('data-frozen-min') || 0) || 0;
    const enteredTarget = cleanNum(targetInput?.value, 0);
    if (frozenMin > 0 && enteredTarget < frozenMin) {
      alert(`🔒 आपका टारगेट ₹${frozenMin.toLocaleString('hi-IN')} पर फ़्रीज़ है! आप इसे कम नहीं कर सकते, केवल बढ़ा सकते हैं (Unfreeze केवल Admin कर सकते हैं)।`);
      return;
    }
    const updated = {
      startDate: document.getElementById('radarStartDate')?.value || '',
      endDate: document.getElementById('radarEndDate')?.value || '',
      salesTarget: enteredTarget,
      salesAchieved: cleanNum(document.getElementById('radarSalesAchieved')?.value, 0),
      retailTarget: cleanNum(document.getElementById('radarRetailTarget')?.value, 0),
      retailAchieved: cleanNum(document.getElementById('radarRetailAchieved')?.value, 0),
      g1Target: cleanNum(document.getElementById('radarG1Target')?.value, 0),
      teamTarget: cleanNum(document.getElementById('radarTeamTarget')?.value, 0),
      callTarget: cleanNum(document.getElementById('radarCallTarget')?.value, 0),
      waTarget: cleanNum(document.getElementById('radarWaTarget')?.value, 0),
      smsTarget: cleanNum(document.getElementById('radarSmsTarget')?.value, 0),
      khataTarget: cleanNum(document.getElementById('radarKhataTarget')?.value, 0)
    };
    saveRadarTargets(updated, true);
    const confirmFreeze = Boolean(document.getElementById('radarConfirmFreezeCheck')?.checked);
    if (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.syncOwnTargetToCloud === 'function') {
      try {
        const result = await window.AarogyamTeamNetwork.syncOwnTargetToCloud(updated, confirmFreeze, { fromMasterModal: true });
        if (!result || result.ok !== true) {
          showToast('☁️ क्लाउड में लक्ष्य सेव नहीं हुआ: ' + (result?.message || 'फिर प्रयास करें'), 'warning');
          return;
        }
      } catch (err) {
        console.error('Radar target cloud save failed:', err);
        showToast('☁️ लक्ष्य मोबाइल में सुरक्षित है, क्लाउड सिंक विफल हुआ। नेटवर्क जाँचकर फिर सेव करें।', 'warning');
        return;
      }
    } else {
      showToast('☁️ नेटवर्क सेवा उपलब्ध नहीं है; लक्ष्य केवल मोबाइल में सुरक्षित हुआ।', 'warning');
      return;
    }
    closeRadarTargetModal();
    showToast('🎯 लक्ष्य क्लाउड में सुरक्षित हुआ!', 'success');
  }

  let isAllocatedTargetsListOpen = false;

  function formatHindiTargetDate(dateStr) {
    if (!dateStr || typeof dateStr !== 'string') return '';
    const parts = dateStr.trim().split('-');
    if (parts.length !== 3) return dateStr;
    const yr = Number(parts[0]);
    const mo = Number(parts[1]);
    const dy = Number(parts[2]);
    if (!yr || !mo || !dy || mo < 1 || mo > 12) return dateStr;
    const months = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
    return `${String(dy).padStart(2, '0')} ${months[mo - 1]} ${yr}`;
  }

  function getCycleGracePeriodInfo() {
    try {
      let activeMeta = null;
      if (typeof getActiveNetsurfCycleMeta === 'function') activeMeta = getActiveNetsurfCycleMeta();
      const effectiveEndStr = (activeMeta && activeMeta.endDate) || vault.custom_cycle_end_date || '';
      if (!effectiveEndStr) return { isGrace: false, overdueDays: 0, line: '' };
      const cycleEndDate = new Date(effectiveEndStr + 'T23:59:59');
      const now = new Date();
      let isClosed = false;
      const snap = (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getLatestSnapshot === 'function')
        ? window.AarogyamTeamNetwork.getLatestSnapshot()
        : null;
      isClosed = Boolean(snap && snap.self_target && snap.self_target.is_closed);
      const rawDiff = cycleEndDate - now;
      if (rawDiff < 0 && !isClosed) {
        const overdueDays = Math.floor(Math.abs(rawDiff) / (1000 * 60 * 60 * 24));
        return {
          isGrace: true,
          overdueDays,
          line: `\n⏳ *ग्रेस पीरियड समय चालू (-${overdueDays} दिन):* क्लोज़िंग की निर्धारित तिथि बीत चुकी है, पर क्लोज़िंग अभी खुली है — अतिरिक्त ग्रेस पीरियड का लाभ उठाकर तुरंत अपना लक्ष्य पूरा करें!`
        };
      }
    } catch (_) { }
    return { isGrace: false, overdueDays: 0, line: '' };
  }

  function getTargetDaysRemainingInfo(endDateStr) {
    if (!endDateStr || typeof endDateStr !== 'string') return { diffDays: null, badgeText: '', msgText: '' };
    const parts = endDateStr.trim().split('-');
    if (parts.length !== 3) return { diffDays: null, badgeText: '', msgText: '' };
    const endD = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(endD.getTime())) return { diffDays: null, badgeText: '', msgText: '' };
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.round((endD.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays > 1) {
      return {
        diffDays: diffDays,
        badgeText: `⏳ ${diffDays} दिन शेष`,
        msgText: `मात्र ${diffDays} दिन लक्ष्य के बचे हैं`
      };
    }
    if (diffDays === 1) {
      return {
        diffDays: 1,
        badgeText: '⚡ कल अंतिम दिन',
        msgText: 'मात्र 1 दिन (कल अंतिम तारीख) लक्ष्य का बचा है'
      };
    }
    if (diffDays === 0) {
      return {
        diffDays: 0,
        badgeText: '🔥 आज अंतिम दिन',
        msgText: 'आज लक्ष्य का अंतिम दिन है'
      };
    }
    return {
      diffDays: diffDays,
      badgeText: `⏳ ग्रेस पीरियड (-${Math.abs(diffDays)} दिन)`,
      msgText: `ग्रेस पीरियड समय (-${Math.abs(diffDays)} दिन) चालू है — साइकिल क्लोज़िंग अभी खुली है, तुरंत अपना लक्ष्य पूरा करें`
    };
  }

  function getEffectiveTargetDates(entry, radarTargets) {
    const rt = radarTargets || getRadarTargets();
    const meta = (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getActiveCycleMeta === 'function')
      ? window.AarogyamTeamNetwork.getActiveCycleMeta()
      : { startDate: '', endDate: '' };
    const useCustom = Boolean(entry && entry.target_dates_custom);
    const startDate = (useCustom && entry.target_start_date)
      ? String(entry.target_start_date).split('T')[0]
      : (rt.startDate || (entry && entry.target_start_date ? String(entry.target_start_date).split('T')[0] : '') || meta.startDate || '');
    const endDate = (useCustom && entry.target_end_date)
      ? String(entry.target_end_date).split('T')[0]
      : (rt.endDate || (entry && entry.target_end_date ? String(entry.target_end_date).split('T')[0] : '') || meta.endDate || '');
    return { startDate, endDate };
  }

  function buildTargetFollowupWhatsAppMessage(entry, overrides = {}) {
    const name = ((entry && entry.name) ? entry.name : 'साथी').trim();
    const rt = getRadarTargets();
    const effDates = getEffectiveTargetDates(entry, rt);
    const startDateStr = overrides.startDate !== undefined && overrides.startDate !== '' ? overrides.startDate : effDates.startDate;
    const endDateStr = overrides.endDate !== undefined && overrides.endDate !== '' ? overrides.endDate : effDates.endDate;
    const targetAmt = overrides.targetAmount !== undefined ? Number(overrides.targetAmount) || 0 : (Number(entry && entry.target_amount) || 0);
    const achievedAmt = overrides.achievedAmount !== undefined ? Number(overrides.achievedAmount) || 0 : (Number(entry && entry.achieved_amount) || 0);
    const powerAmt = overrides.powerAmount !== undefined
      ? Number(overrides.powerAmount) || 0
      : Math.max(0, (Number(entry && entry.power_cf) || 0) + (Number(entry && entry.team1_achieved) || 0));
    const remainingAmt = Math.max(0, targetAmt - achievedAmt);
    const pct = targetAmt > 0 ? Math.min(999, Math.round((achievedAmt / targetAmt) * 100)) : 0;

    const startFmt = formatHindiTargetDate(startDateStr);
    const endFmt = formatHindiTargetDate(endDateStr);
    let periodText = 'इस माह';
    if (startFmt && endFmt) periodText = `${startFmt} से ${endFmt}`;
    else if (endFmt) periodText = endFmt;
    else if (startFmt) periodText = `${startFmt} से`;

    const daysInfo = getTargetDaysRemainingInfo(endDateStr);
    const myName = getUserDisplayName();

    let msg = `🙏 *नमस्कार ${name} जी,*\n\n`;
    msg += `आपसे हमारी बात हुई थी जिसमें आपने *${periodText}* तक *₹${targetAmt.toLocaleString('hi-IN')}* के बिज़नेस का लक्ष्य तय किया था।\n\n`;
    msg += `📊 *आपके लक्ष्य की ताज़ा रिपोर्ट:*\n`;
    msg += `• 🎯 तय लक्ष्य: *₹${targetAmt.toLocaleString('hi-IN')}*\n`;
    msg += `• 🏆 अब तक प्राप्त: *₹${achievedAmt.toLocaleString('hi-IN')} (${pct}%)*\n`;
    msg += `• ⏳ बाकी लक्ष्य: *₹${remainingAmt.toLocaleString('hi-IN')}*\n`;
    if (powerAmt > 0 || (entry && (entry.is_network_member || entry.type === 'team'))) {
      msg += `• ⚡ पावर टीम बैलेंस: *₹${powerAmt.toLocaleString('hi-IN')}*${powerAmt > 0 ? ' (Working लेग में मैच कर कमीशन पाएँ!)' : ''}\n`;
    }
    if (daysInfo.msgText) {
      msg += `• 📅 समय शेष: *${daysInfo.msgText}*\n`;
    }
    msg += `\n`;
    if (remainingAmt === 0 && achievedAmt > 0) {
      msg += `🎉 *बधाई हो!* आपने अपना लक्ष्य पूरा कर लिया है। आगे की ग्रोथ के लिए भी मैं आपके साथ हूँ!\n\n`;
    } else {
      msg += `🤝 कृपया बताएं यदि आपको मेरी कोई मदद या सपोर्ट चाहिए — हमें मिलकर यह लक्ष्य हर हाल में पूरा करना है!\n\n`;
    }
    msg += `आपका शुभचिंतक,\n*${myName}*`;
    return msg;
  }

  function shareTargetForContactOnWhatsApp(id, mobile, overrides = null) {
    const cleanId = String(id || '').trim();
    const cleanMob = sanitize10DigitMobile(mobile || id || '');
    const entries = getLocalDiaryEntries();
    let entry = entries.find(e =>
      (cleanId && (String(e.id) === cleanId || e.id === cleanId)) ||
      (cleanMob && sanitize10DigitMobile(e.mobile) === cleanMob)
    );
    if (!entry && cleanMob.length === 10) {
      entry = resolveNetworkMemberByMobile(cleanMob);
    }
    if (!entry) {
      if (typeof showToast === 'function') showToast('⚠️ संपर्क विवरण नहीं मिला!', 'warning');
      return;
    }

    const effTarget = (overrides && overrides.targetAmount !== undefined) ? (Number(overrides.targetAmount) || 0) : (Number(entry.target_amount) || 0);
    if (!(effTarget > 0)) {
      if (typeof showToast === 'function') showToast('⚠️ कृपया पहले टारगेट राशि (₹) दर्ज करें!', 'warning');
      else alert('कृपया पहले टारगेट राशि (₹) दर्ज करें!');
      return;
    }

    const msg = buildTargetFollowupWhatsAppMessage(entry, overrides || {});
    const targetMob = sanitize10DigitMobile(entry.mobile || cleanMob);
    const waUrl = targetMob
      ? `https://api.whatsapp.com/send?phone=91${targetMob}&text=${encodeURIComponent(msg)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank');

    try {
      if (!entry.activity_log) entry.activity_log = [];
      entry.activity_log.unshift({
        type: 'whatsapp',
        remark: `🎯 टारगेट फॉलो-अप WhatsApp शेयर (₹${effTarget.toLocaleString('hi-IN')})`,
        timestamp: new Date().toISOString()
      });
      saveLocalDiaryEntries(entries);
      syncDiaryToVaultAsync(entries);
      incrementTodayActionCount('wa');
      if (typeof renderTodoPlanner === 'function') renderTodoPlanner();
      if (typeof renderGrowthProjection === 'function') renderGrowthProjection();
    } catch (_) { }
  }

  function shareTargetRemarkOnWhatsApp() {
    const entries = getLocalDiaryEntries();
    const entry = findEntryForCallRemarkModal(entries);
    if (!entry) {
      if (typeof showToast === 'function') showToast('⚠️ संपर्क विवरण नहीं मिला!', 'warning');
      return;
    }

    const rawTgt = document.getElementById('callRemarkTargetAmount')?.value ?? '';
    const rawAch = document.getElementById('callRemarkAchievedAmount')?.value ?? '';
    const rawPwr = document.getElementById('callRemarkPowerAmount')?.value ?? '';
    const inputStartDate = document.getElementById('callRemarkTargetStartDate')?.value || '';
    const inputEndDate = document.getElementById('callRemarkTargetEndDate')?.value || '';

    const finalTargetAmt = rawTgt !== '' ? Math.max(0, Number(rawTgt) || 0) : (Number(entry.target_amount) || 0);
    const finalAchievedAmt = rawAch !== '' ? Math.max(0, Number(rawAch) || 0) : (Number(entry.achieved_amount) || 0);
    const finalPowerAmt = rawPwr !== '' ? Math.max(0, Number(rawPwr) || 0) : Math.max(0, (Number(entry.power_cf) || 0) + (Number(entry.team1_achieved) || 0));

    shareTargetForContactOnWhatsApp(entry.id || entry.mobile, entry.mobile, {
      targetAmount: finalTargetAmt,
      achievedAmount: finalAchievedAmt,
      powerAmount: finalPowerAmt,
      startDate: inputStartDate,
      endDate: inputEndDate
    });
  }

  function toggleAllocatedTargetsList() {
    openWatchCrossCheckModal('target');
  }

  function closeAllocatedTargetsModal() {
    const modal = document.getElementById('allocatedTargetsModal');
    if (modal) {
      modal.style.removeProperty('display');
      modal.style.setProperty('display', 'none', 'important');
    }
  }

  function renderAllocatedTargetsList() {
    const container = document.getElementById('acRadarAllocatedListContainer');
    if (container) {
      container.style.display = 'none';
      container.innerHTML = '';
    }
    const targetModal = document.getElementById('allocatedTargetsModal');
    if (targetModal && targetModal.style.display === 'flex') {
      renderWatchCrossCheckModal('target');
    }
    const achModal = document.getElementById('achievedBreakdownModal');
    if (achModal && achModal.style.display === 'flex') {
      renderWatchCrossCheckModal('achieved');
    }
  }

  // Growth & Closing Projection Engine (Speedometer Cockpit, KPI Boxes Themed & Bahi Khata Due)
  function getRetailPctForWeek(amt) {
    const n = Number(amt) || 0;
    if (n <= 0) return 0;
    if (n <= 2000) return 5;
    if (n <= 4000) return 10;
    if (n <= 8000) return 12;
    return 15;
  }

  function getGenerationPct(amt) {
    const n = Number(amt) || 0;
    if (n < 10000) return 0;
    if (n < 20000) return 3;
    if (n < 40000) return 4;
    if (n < 80000) return 5;
    if (n < 120000) return 6;
    if (n < 160000) return 7;
    return 8;
  }

  function getIncomeCalcState(defaultConsumerTarget) {
    const rateInfo = (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getMyTeamRateInfo === 'function')
      ? window.AarogyamTeamNetwork.getMyTeamRateInfo()
      : { effectiveRate: 3, autoRate: 3, isManual: false };
    try {
      const key = getScopedDiaryKey('SMART_ETAILER_INCOME_CALC');
      const raw = JSON.parse(localStorage.getItem(key) || 'null');
      if (raw && typeof raw === 'object') {
        const weeks = Array.isArray(raw.weeks) ? raw.weeks.map(x => Number(x) || 0) : [0, 0, 0, 0];
        while (weeks.length < 4) weeks.push(0);
        const isManualPct = Boolean(raw.teamPctManual) && [3, 4, 5].includes(Number(raw.teamPct));
        const resolvedTeamPct = [3, 4, 5].includes(Number(rateInfo.savedRate))
          ? Number(rateInfo.savedRate)
          : (isManualPct ? Number(raw.teamPct) : (Number(rateInfo.effectiveRate) || 3));
        return {
          weeksCount: Math.min(4, Math.max(1, Number(raw.weeksCount) || 1)),
          weeks: weeks.slice(0, 4),
          genBiz: Number(raw.genBiz) || 0,
          powerTeam: Number(raw.powerTeam) || 0,
          teamPct: resolvedTeamPct,
          teamPctManual: Boolean(rateInfo.savedRate || isManualPct),
          autoTeamPct: Number(rateInfo.autoRate) || 3,
          manualWeeks: Boolean(raw.manualWeeks),
          manualGen: Boolean(raw.manualGen),
          manualPower: Boolean(raw.manualPower)
        };
      }
    } catch (_) { }
    return {
      weeksCount: 1,
      weeks: [Number(defaultConsumerTarget) || 0, 0, 0, 0],
      genBiz: 0,
      powerTeam: 0,
      teamPct: Number(rateInfo.effectiveRate) || 3,
      teamPctManual: Boolean(rateInfo.isManual),
      autoTeamPct: Number(rateInfo.autoRate) || 3,
      manualWeeks: false,
      manualGen: false,
      manualPower: false
    };
  }

  function saveIncomeCalcState(state) {
    try {
      localStorage.setItem(getScopedDiaryKey('SMART_ETAILER_INCOME_CALC'), JSON.stringify(state));
      markMyTeamCloudDirty();
    } catch (_) { }
  }

  function computeNetsurfIncomeMetrics(calcState, workingTeamAmt, totalExp, totalExtraInc) {
    const weeksCount = Math.min(4, Math.max(1, Number(calcState.weeksCount) || 1));
    const weekResults = [];
    let retailTotal = 0;
    for (let i = 0; i < 4; i++) {
      const wAmt = i < weeksCount ? Math.max(0, Number(calcState.weeks[i]) || 0) : 0;
      const pct = getRetailPctForWeek(wAmt);
      const inc = Math.round((wAmt * pct) / 100);
      weekResults.push({ amt: wAmt, pct, income: inc });
      if (i < weeksCount) retailTotal += inc;
    }

    const genBiz = Math.max(0, Number(calcState.genBiz) || 0);
    const genPct = getGenerationPct(genBiz);
    const genIncome = Math.round((genBiz * genPct) / 100);

    const pt = Math.max(0, Number(calcState.powerTeam) || 0);
    const wt = Math.max(0, Number(workingTeamAmt) || 0);
    const teamPct = [3, 4, 5].includes(Number(calcState.teamPct)) ? Number(calcState.teamPct) : 3;
    const matchedTurnover = (pt > 0 && wt > 0) ? Math.min(pt, wt) : 0;
    const remainingPowerCF = Math.max(0, pt - wt);
    const teamCommission = Math.round(matchedTurnover * ((teamPct * 2) / 100));

    // Combined G1 + Team Commission silent net payout (0.86 factor applied silently without showing deduction %; Retail weekly profit NEVER merges into Cycle Payout!)
    const combinedGenTeamGross = genIncome + teamCommission;
    const netGenTeamPayout = Math.round(combinedGenTeamGross * 0.86);
    const grossIncome = netGenTeamPayout;
    const finalIncome = grossIncome + (Number(totalExtraInc) || 0) - (Number(totalExp) || 0);
    return { weeksCount, weekResults, retailTotal, genPct, genIncome, teamPct, matchedTurnover, remainingPowerCF, teamCommission, combinedGenTeamGross, netGenTeamPayout, grossIncome, finalIncome };
  }

  function syncIncomeCalcDOMMetrics(metrics, consumerTarget, workingTeamAutoAmt, allTotalExp, allTotalFieldIncome) {
    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    metrics.weekResults.forEach((wr, idx) => {
      setTxt(`calcRetailWeekPct_${idx}`, `${wr.pct}%`);
      setTxt(`calcRetailWeekOut_${idx}`, `➔ ₹${wr.income.toLocaleString('hi-IN')}`);
    });
    setTxt('calcRetailTotalLabel', `कुल Retail Income (Week 1–${metrics.weeksCount}):`);
    setTxt('calcRetailTotalOut', `₹${metrics.retailTotal.toLocaleString('hi-IN')}`);
    setTxt('calcGenSlabBadge', `${metrics.genPct}% स्लैब`);
    setTxt('calcGenOut', `➔ ₹${metrics.genIncome.toLocaleString('hi-IN')}`);
    setTxt('calcWorkingTeamVal', `₹${workingTeamAutoAmt.toLocaleString('hi-IN')}`);
    setTxt('calcTeamMatchMeta', `Team Commission (${metrics.teamPct}%×2 = ${metrics.teamPct * 2}%):`);
    setTxt('calcTeamOut', `₹${metrics.teamCommission.toLocaleString('hi-IN')}`);
    setTxt('calcMatchedOut', `₹${(metrics.matchedTurnover || 0).toLocaleString('hi-IN')}`);
    setTxt('calcRemainingPowerOut', `₹${(metrics.remainingPowerCF || 0).toLocaleString('hi-IN')}`);
    setTxt('calcSumRetail', `₹${metrics.retailTotal.toLocaleString('hi-IN')} (अलग साप्ताहिक)`);
    setTxt('calcSumGenTeamNet', `+ ₹${(metrics.netGenTeamPayout || 0).toLocaleString('hi-IN')}`);
    setTxt('calcSumRemPower', `₹${(metrics.remainingPowerCF || 0).toLocaleString('hi-IN')}`);
    setTxt('calcGrossOut', `₹${metrics.grossIncome.toLocaleString('hi-IN')}`);
    setTxt('calcSumExp', `- ₹${(Number(allTotalExp) || 0).toLocaleString('hi-IN')}`);
    setTxt('calcFinalOut', `₹${metrics.finalIncome.toLocaleString('hi-IN')}`);
    const ptEl = document.getElementById('calcPowerTeamInput');
    const noteEl = document.getElementById('calcTeamZeroPtNote');
    if (noteEl && ptEl) noteEl.style.display = Number(ptEl.value) > 0 ? 'none' : 'block';
  }

  function getUnifiedRadarMetrics(entriesList) {
    const entries = Array.isArray(entriesList) ? entriesList : getLocalDiaryEntries();
    const activeDiaryEntries = entries.filter(e => !e.is_side_diary);
    const radarTargets = getRadarTargets();
    const cleanNum = (val, def = 0) => {
      const n = Number(String(val || '').replace(/[^0-9.]/g, ''));
      return (!isNaN(n) && n > 0) ? n : def;
    };
    const cloudSnap = window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getLatestSnapshot === 'function'
      ? window.AarogyamTeamNetwork.getLatestSnapshot() : null;
    const hasCloudNet = Boolean(cloudSnap && cloudSnap.self_node && cloudSnap.self_node.member_mobile);
    const cloudTargetObj = (cloudSnap && cloudSnap.self_target) || {};
    const cloudSelfT = Number(cloudTargetObj.self_target) || 0;
    const cloudConsT = Number(cloudTargetObj.consumer_target) || 0;
    const cloudT1Target = Number(cloudTargetObj.team1_target) || 0; // Power Leg (EXCLUDED from Watch)
    const cloudT2RealTarget = Number(cloudTargetObj.team2_target) || 0;
    const cloudT2Target = Number(cloudTargetObj.team2_watch_target) || cloudT2RealTarget; // Includes assigned Team 2 targets
    const cloudDownlineTarget = cloudT2Target;
    const cloudAssignedTarget = Number(cloudTargetObj.assigned_by_upline_target) || 0;
    // AC Radar Watch includes assigned targets on Team 2; Team 1 Power remains excluded.
    const cloudWorkingTarget = cloudSelfT + cloudConsT + cloudT2Target;

    const cloudSelfAch = Number(cloudTargetObj.self_achieved) || 0;
    const cloudConsAch = Number(cloudTargetObj.consumer_achieved) || 0;
    const cloudT1Ach = Number(cloudTargetObj.team1_achieved) || 0; // Power Leg (EXCLUDED from Watch Achieved)
    const cloudT2Ach = Number(cloudTargetObj.team2_achieved) || 0; // Working / Weaker Leg (INCLUDED in Watch Achieved)
    const cloudPowerCF = Number(cloudTargetObj.power_carry_forward) || 0;

    const hasManualTarget = Boolean(radarTargets && radarTargets.updatedAt && Number(radarTargets.salesTarget) > 0);
    const localMasterVal = hasManualTarget ? cleanNum(radarTargets.salesTarget, 0) : 0;
    const netMobSet = new Set(
      ((window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getAllLoadedNetworkNodes === 'function')
        ? window.AarogyamTeamNetwork.getAllLoadedNetworkNodes()
        : []).map(n => sanitize10DigitMobile(n.member_mobile)).filter(m => m.length === 10)
    );
    const localNonTeamEntries = activeDiaryEntries.filter(e => {
      if (!e || e.is_side_diary || e.is_network_member || e.type === 'team') return false;
      const em = sanitize10DigitMobile(e.mobile);
      if (em.length === 10 && netMobSet.has(em)) return false; // Strict ZERO-LEAK: Team members NEVER double-count in Consumer Retail!
      return true;
    });
    const localNonTeamAllocated = localNonTeamEntries.reduce((acc, e) => acc + (Number(e.target_amount) || 0), 0);
    const localNonTeamAchieved = localNonTeamEntries.reduce((acc, e) => acc + (Number(e.achieved_amount) || 0), 0);
    const consumerAutoshipTarget = localNonTeamAllocated;
    const manualRetailTarget = cleanNum(radarTargets.retailTarget, 0);
    const manualRetailAchieved = cleanNum(radarTargets.retailAchieved, 0);

    const manualAchieved = cleanNum(radarTargets.salesAchieved, 0);
    const autoshipItems = localNonTeamEntries.filter(e => e.type === 'autoship' || e.is_autoship);
    const autoshipAchieved = autoshipItems.reduce((acc, e) => acc + (Number(e.target_amount || e.achieved_amount || 0)), 0);

    const retailTarget = hasCloudNet
      ? Math.max(cloudConsT, manualRetailTarget, localNonTeamAllocated)
      : Math.max(manualRetailTarget, localNonTeamAllocated);
    const retailAchieved = hasCloudNet
      ? Math.max(cloudConsAch, manualRetailAchieved, localNonTeamAchieved)
      : Math.max(manualRetailAchieved, localNonTeamAchieved);
    const retailAllocated = localNonTeamAllocated;
    const retailUnallocated = Math.max(0, retailTarget - retailAllocated);

    const cloudWorkingMaster = cloudSelfT + retailTarget + cloudT2Target;
    const masterTarget = hasCloudNet
      ? Math.max(cloudWorkingMaster, localMasterVal, cloudAssignedTarget)
      : Math.max(localMasterVal, retailTarget);
    // STRICT WATCH ACHIEVEMENT: Self + Consumer Retail + Working/Weaker Leg (Team 2) ONLY — ZERO Team 1 Power or Power CF!
    const totalAchieved = hasCloudNet
      ? (cloudSelfAch + retailAchieved + cloudT2Ach)
      : (manualAchieved + retailAchieved + autoshipAchieved);
    const allocatedTarget = hasCloudNet
      ? (cloudT2Target + retailAllocated)
      : localNonTeamAllocated;

    const cloudWtAch = cloudT2Ach;
    const cloudPowerTeam = cloudT1Ach + cloudPowerCF; // Used ONLY inside Income Calculator Power input
    // MANAS XXXIX & XLII.6: Generation Commission calculates on Direct Generation 1 Business (gen1_business_achieved), matching My Account & Server Closing!
    const cloudGenBiz = Number(cloudTargetObj.gen1_business_achieved) || 0;
    const workingTeamAutoAmt = hasCloudNet ? cloudWtAch : (manualAchieved + retailAchieved);
    const retailAutoCalcAmt = retailAchieved > 0 ? retailAchieved : retailTarget;
    const g1Target = Number(cloudTargetObj.gen1_business_target) || 0;
    const g1Achieved = Number(cloudTargetObj.gen1_business_achieved) || 0;

    return {
      radarTargets,
      cloudSnap,
      hasCloudNet,
      cloudTargetObj,
      masterTarget,
      totalAchieved,
      allocatedTarget,
      consumerAutoshipTarget,
      cloudPowerTeam,
      cloudGenBiz,
      workingTeamAutoAmt,
      localNonTeamAllocated,
      cloudDownlineTarget,
      cloudT1Target,
      cloudT1Ach,
      cloudT2RealTarget,
      cloudT2ProposedTarget: Math.max(0, cloudT2Target - cloudT2RealTarget),
      cloudT2Target,
      cloudT2Ach,
      retailTarget,
      retailAchieved,
      retailAllocated,
      retailUnallocated,
      retailAutoCalcAmt,
      g1Target,
      g1Achieved
    };
  }

  function refreshIncomeCalculatorLive(rebuildDom) {
    const entries = getLocalDiaryEntries();
    const u = getUnifiedRadarMetrics(entries);

    const cfList = (typeof getLocalCashflow === 'function') ? getLocalCashflow() : [];
    let allTotalExp = 0, allTotalFieldIncome = 0;
    cfList.forEach(c => {
      const isExp = c.is_expense !== undefined ? Boolean(c.is_expense) : (c.type !== 'income' && c.type !== 'retail' && c.type !== 'discount' && c.type !== 'income_other');
      const amt = Number(c.amount) || 0;
      if (isExp) allTotalExp += amt;
      else allTotalFieldIncome += amt;
    });

    const state = getIncomeCalcState(u.retailAutoCalcAmt);
    if (!state.manualWeeks) state.weeks[0] = u.retailAutoCalcAmt;
    if (!state.manualPower) state.powerTeam = u.cloudPowerTeam;
    if (!state.manualGen) state.genBiz = u.cloudGenBiz;
    if (rebuildDom) {
      renderGrowthProjection(true);
      return;
    }
    const metrics = computeNetsurfIncomeMetrics(state, u.workingTeamAutoAmt, allTotalExp, allTotalFieldIncome);
    syncIncomeCalcDOMMetrics(metrics, u.retailAutoCalcAmt, u.workingTeamAutoAmt, allTotalExp, allTotalFieldIncome);
  }

  function updateRetailWeekValue(idx, val) {
    const cleanVal = Number(String(val ?? '').replace(/[^0-9.]/g, '')) || 0;
    const state = getIncomeCalcState(0);
    state.weeks[idx] = Math.max(0, cleanVal);
    state.manualWeeks = true;
    saveIncomeCalcState(state);
    refreshIncomeCalculatorLive(false);
  }

  function resetIncomeCalcAutoSync() {
    const u = getUnifiedRadarMetrics(getLocalDiaryEntries());
    const state = getIncomeCalcState(u.retailAutoCalcAmt);
    state.manualWeeks = false;
    state.manualGen = false;
    state.manualPower = false;
    state.weeks[0] = u.retailAutoCalcAmt;
    state.genBiz = u.cloudGenBiz;
    state.powerTeam = u.cloudPowerTeam;
    saveIncomeCalcState(state);
    refreshIncomeCalculatorLive(true);
  }

  function addRetailCalcWeek() {
    const state = getIncomeCalcState(0);
    if (state.weeksCount < 4) state.weeksCount++;
    saveIncomeCalcState(state);
    refreshIncomeCalculatorLive(true);
  }

  function removeRetailCalcWeek(weekIdx) {
    const state = getIncomeCalcState(0);
    if (state.weeksCount > 1) {
      const targetIdx = (weekIdx !== undefined && weekIdx !== null && Number(weekIdx) >= 1 && Number(weekIdx) < state.weeksCount)
        ? Number(weekIdx)
        : (state.weeksCount - 1);
      state.weeks.splice(targetIdx, 1);
      while (state.weeks.length < 4) state.weeks.push(0);
      state.weeks = state.weeks.slice(0, 4);
      state.weeksCount--;
    }
    saveIncomeCalcState(state);
    refreshIncomeCalculatorLive(true);
  }

  function fillConsumerTargetIntoWeek1() {
    const entries = getLocalDiaryEntries();
    const consumerTarget = entries
      .filter(e => e.type === 'customer' || e.type === 'autoship' || e.is_autoship)
      .reduce((acc, e) => acc + (Number(e.target_amount) || 0), 0);
    const state = getIncomeCalcState(consumerTarget);
    state.weeks[0] = consumerTarget;
    saveIncomeCalcState(state);
    refreshIncomeCalculatorLive(true);
  }

  function updateGenBizValue(val) {
    const state = getIncomeCalcState(0);
    state.genBiz = Math.max(0, Number(val) || 0);
    state.manualGen = true;
    saveIncomeCalcState(state);
    refreshIncomeCalculatorLive(false);
  }

  function updatePowerTeamValue(val) {
    const state = getIncomeCalcState(0);
    state.powerTeam = Math.max(0, Number(val) || 0);
    state.manualPower = true;
    saveIncomeCalcState(state);
    refreshIncomeCalculatorLive(false);
  }

  function updateTeamCalcPct(val) {
    const state = getIncomeCalcState(0);
    if (val === 'auto' || val === '' || val === null) {
      state.teamPctManual = false;
      state.teamPct = state.autoTeamPct || 3;
      saveIncomeCalcState(state);
      if (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.setMyTeamRatePct === 'function') {
        window.AarogyamTeamNetwork.setMyTeamRatePct('auto', { skipCalcRefresh: true, skipModalRefresh: true });
      }
      refreshIncomeCalculatorLive(false);
      return;
    }
    const cleanPct = [3, 4, 5].includes(Number(val)) ? Number(val) : 3;
    state.teamPct = cleanPct;
    state.teamPctManual = true;
    saveIncomeCalcState(state);
    if (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.setMyTeamRatePct === 'function') {
      window.AarogyamTeamNetwork.setMyTeamRatePct(cleanPct, { skipCalcRefresh: true, skipModalRefresh: true });
    }
    refreshIncomeCalculatorLive(false);
  }

  function renderGrowthProjection(forceRebuildCalc) {
    const box = document.getElementById('diaryGrowthProjectionBox');

    const entries = getLocalDiaryEntries();
    let custCount = 0;
    let prospectCount = 0;
    let joinedCount = 0;
    let activeCount = 0;
    let totalDues = 0;

    entries.forEach(e => {
      totalDues += (Number(e.due_amount) || 0);
      if (e.type === 'customer') {
        custCount++;
      } else {
        if (e.team_status === 'prospect' || !e.team_status) prospectCount++;
        else if (e.team_status === 'joined') joinedCount++;
        else if (e.team_status === 'active' || e.team_status === 'core') activeCount++;
      }
    });

    const kb = getKbEntries();
    const custBalMap = new Map();
    let totalKbGot = 0;
    kb.forEach(k => {
      const mob = k.customer_mobile || 'unknown';
      const cur = custBalMap.get(mob) || 0;
      const amt = Number(k.amount) || 0;
      if (k.tx_type === 'GAVE') {
        custBalMap.set(mob, cur + amt);
      } else if (k.tx_type === 'GOT') {
        custBalMap.set(mob, cur - amt);
        totalKbGot += amt;
      }
    });
    let totalKbDue = 0;
    custBalMap.forEach((bal) => {
      if (bal > 0) totalKbDue += bal;
    });
    const finalDueAmount = Math.max(0, totalDues, totalKbDue);

    const dueEl = document.getElementById('acRadarTotalDueAmount');
    if (dueEl) {
      dueEl.textContent = '₹' + finalDueAmount.toLocaleString('hi-IN') + ' बाकी उधारी';
    }

    // Dynamic Formula Targets for AC Radar
    const biofitFarmers = Math.max(1, entries.filter(e => e.need === 'crop_doctor' || !e.need || e.type === 'customer').length);
    const biofitTargetVal = Math.max(15000, biofitFarmers * 2500);
    const healthCount = Math.max(1, entries.filter(e => e.need === 'health_wellness').length);
    const healthTargetVal = Math.max(10000, healthCount * 1800);
    const joinsTargetVal = Math.max(3, Math.ceil((prospectCount + joinedCount) * 0.3) || 3);

    const biofitTargetEl = document.getElementById('acTargetBiofit');
    const biofitFormulaEl = document.getElementById('acTargetBiofitFormula');
    if (biofitTargetEl) biofitTargetEl.textContent = '₹' + biofitTargetVal.toLocaleString('hi-IN');
    if (biofitFormulaEl) biofitFormulaEl.textContent = `${biofitFarmers} किसान × ₹2,500 अनुमान`;

    const healthTargetEl = document.getElementById('acTargetNaturamore');
    const healthFormulaEl = document.getElementById('acTargetNaturamoreFormula');
    if (healthTargetEl) healthTargetEl.textContent = '₹' + healthTargetVal.toLocaleString('hi-IN');
    if (healthFormulaEl) healthFormulaEl.textContent = `${healthCount} न्यूट्रिशन × ₹1,800 अनुमान`;

    const joinsTargetEl = document.getElementById('acTargetJoins');
    const joinsFormulaEl = document.getElementById('acTargetJoinsFormula');
    if (joinsTargetEl) joinsTargetEl.textContent = `${joinsTargetVal} साथी`;
    if (joinsFormulaEl) joinsFormulaEl.textContent = `${prospectCount + joinedCount} प्रोस्पेक्ट्स का 30% क्लोजिंग`;

    // Render AC Radar Speedometer Dashboard & Target Gap Analysis
    const radarContainer = document.getElementById('acRadarSpeedometerContainer');
    const unified = getUnifiedRadarMetrics(entries);
    if (radarContainer) {
      const radarTargets = unified.radarTargets;
      const cleanNum = (val, def = 0) => {
        const n = Number(String(val || '').replace(/[^0-9.]/g, ''));
        return (!isNaN(n) && n > 0) ? n : def;
      };
      const cloudSnap = unified.cloudSnap;
      const hasCloudNet = unified.hasCloudNet;
      const masterTarget = unified.masterTarget;
      const totalAchieved = unified.totalAchieved;
      const overallPct = masterTarget > 0 ? Math.round((totalAchieved / masterTarget) * 100) : 0;

      const activeDiaryEntries = entries.filter(e => !e.is_side_diary);
      const allocatedTarget = unified.allocatedTarget;
      const allNetNodes = (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getAllLoadedNetworkNodes === 'function')
        ? window.AarogyamTeamNetwork.getAllLoadedNetworkNodes()
        : (Array.isArray(cloudSnap?.direct_children) ? cloudSnap.direct_children : []);
      const cloudDownlineCnt = allNetNodes.filter(c => Number(c.effective_total_target) > 0 || Number(c.assigned_by_upline_target) > 0).length;
      const localNonTeamCnt = activeDiaryEntries.filter(e => e.type !== 'team' && !e.is_network_member && Number(e.target_amount) > 0).length;
      const allocatedContactCount = hasCloudNet
        ? (cloudDownlineCnt + localNonTeamCnt)
        : activeDiaryEntries.filter(e => Number(e.target_amount) > 0).length;
      const liveTeamProgress = Math.max(allocatedTarget, totalAchieved);
      const unallocatedGap = Math.max(0, masterTarget - liveTeamProgress);
      const remainingSalesGap = Math.max(0, masterTarget - totalAchieved);

      // Center-Zero Balance Gauge (0 Center = Universal Master Target; moves live with both Team Target & Live Achievement)
      const allocDiff = liveTeamProgress - masterTarget;
      const allocDiffPct = masterTarget > 0 ? Math.round((allocDiff / masterTarget) * 100) : 0;
      const allocDiffAbsStr = '₹' + Math.abs(allocDiff).toLocaleString('hi-IN');

      let balanceNeedleDeg = 0;
      if (allocDiffPct < 0) {
        balanceNeedleDeg = Math.max(-90, (allocDiffPct / 100) * 90);
      } else if (allocDiffPct > 0) {
        if (allocDiffPct <= 20) balanceNeedleDeg = (allocDiffPct / 20) * 30;
        else if (allocDiffPct <= 50) balanceNeedleDeg = 30 + ((allocDiffPct - 20) / 30) * 30;
        else balanceNeedleDeg = 60 + Math.min(30, ((allocDiffPct - 50) / 50) * 30);
      }
      if (isNaN(balanceNeedleDeg)) balanceNeedleDeg = 0;

      let balZoneTitle = '🟢 0 संतुलन (लक्ष्य के ठीक बराबर)';
      let balZoneColor = '#15803d';
      let balZoneBg = '#dcfce7';
      let balNeedleColor = '#16a34a';
      let balHintText = 'टीम ने आपके यूनिवर्सल लक्ष्य के ठीक बराबर (100%) गति पक्की कर दी है।';
      if (allocDiffPct < 0) {
        balZoneTitle = `🔴 ${allocDiffPct}% (${allocDiffAbsStr} कम)`;
        balZoneColor = '#b91c1c';
        balZoneBg = '#fee2e2';
        balNeedleColor = '#dc2626';
        balHintText = `लक्ष्य पूरा करने हेतु टीम चाल अभी ${allocDiffAbsStr} कम है — नए साथियों/टारगेट जोड़ें!`;
      } else if (allocDiffPct >= 1 && allocDiffPct <= 20) {
        balZoneTitle = `🟢 +${allocDiffPct}% (+${allocDiffAbsStr} अतिरिक्त)`;
        balZoneColor = '#15803d';
        balZoneBg = '#dcfce7';
        balNeedleColor = '#16a34a';
        balHintText = `बहुत बढ़िया! लाइव चाल लक्ष्य से +${allocDiffPct}% आगे निकल चुकी है।`;
      } else if (allocDiffPct > 20 && allocDiffPct <= 50) {
        balZoneTitle = `🟠 +${allocDiffPct}% ऑरेंज टीम पावर (+${allocDiffAbsStr})`;
        balZoneColor = '#c2410c';
        balZoneBg = '#ffedd5';
        balNeedleColor = '#ea580c';
        balHintText = `शानदार स्ट्रेच! मुख्य लक्ष्य से +${allocDiffAbsStr} ज़्यादा लाइव चाल बनी है!`;
      } else if (allocDiffPct > 50) {
        balZoneTitle = `⚫ +${allocDiffPct}% ब्लैक डायमंड टीम पावर (+${allocDiffAbsStr})`;
        balZoneColor = '#0f172a';
        balZoneBg = '#fef08a';
        balNeedleColor = '#0f172a';
        balHintText = `अद्भुत टीम पावर! लाइव चाल मुख्य लक्ष्य से +${allocDiffAbsStr} (+${allocDiffPct}%) ऊपर चल रही है!`;
      }

      // Live Achievement vs Remaining Gap color logic (Red shrinking -> Green 0 -> Orange/Black)
      const achGap = totalAchieved - masterTarget;
      const achGapPct = masterTarget > 0 ? Math.round((achGap / masterTarget) * 100) : 0;
      const achGapText = achGap < 0
        ? `🔴 अभी -₹${Math.abs(achGap).toLocaleString('hi-IN')} (${achGapPct}%) बाकी`
        : (achGap === 0
          ? '🟢 0 गैप — 100% लक्ष्य पूरा!'
          : (overallPct <= 120
            ? `🟠 +₹${achGap.toLocaleString('hi-IN')} (+${achGapPct}%) सुपर अचीव`
            : `⚫ +₹${achGap.toLocaleString('hi-IN')} (+${achGapPct}%) ब्लैक डायमंड!`));
      const achGapBarColor = achGap < 0 ? '#dc2626' : (overallPct <= 100 ? '#16a34a' : (overallPct <= 120 ? '#ea580c' : '#0f172a'));

      let needleDeg = -90;
      if (overallPct <= 100) {
        needleDeg = -90 + (overallPct / 100) * 120;
      } else if (overallPct <= 120) {
        needleDeg = 30 + ((overallPct - 100) / 20) * 30;
      } else {
        needleDeg = 60 + Math.min(30, ((overallPct - 120) / 80) * 30);
      }
      if (isNaN(needleDeg)) needleDeg = -90;

      let zoneTitle = '🟢 मानक लक्ष्य (प्रगति पर)';
      let zoneBadgeBg = '#dcfce7';
      let zoneTextColor = '#15803d';
      let needleColor = '#16a34a';

      if (overallPct >= 100 && overallPct <= 120) {
        zoneTitle = '🟠 सुपर अचीवर (+20% स्ट्रेच पार!)';
        zoneBadgeBg = '#ffedd5';
        zoneTextColor = '#c2410c';
        needleColor = '#ea580c';
      } else if (overallPct > 120) {
        zoneTitle = '⚫ लीजेंडरी / डबल अचीवर (Black Diamond 💎)';
        zoneBadgeBg = '#fef08a';
        zoneTextColor = '#000000';
        needleColor = '#0f172a';
      }

      const todayKey = new Date().toISOString().split('T')[0];
      let counts = JSON.parse(localStorage.getItem(getScopedDiaryKey('AI_DIARY_TODAY_COUNTS')) || '{}');
      const todayCalls = (counts.date === todayKey) ? Number(counts.call || 0) : 0;
      const todayWa = (counts.date === todayKey) ? Number(counts.wa || 0) : 0;
      const teamJoins = joinedCount + activeCount;

      const tTeam = cleanNum(radarTargets.teamTarget, 0);
      const tCall = cleanNum(radarTargets.callTarget, 0);
      const tWa = cleanNum(radarTargets.waTarget, 0);
      const tKhata = cleanNum(radarTargets.khataTarget, 0);
      const teamPct = tTeam > 0 ? Math.min(200, Math.round((teamJoins / tTeam) * 100)) : 0;
      const callPct = tCall > 0 ? Math.min(200, Math.round((todayCalls / tCall) * 100)) : 0;
      const waPct = tWa > 0 ? Math.min(200, Math.round((todayWa / tWa) * 100)) : 0;
      const khataPct = tKhata > 0 ? Math.min(200, Math.round((totalKbGot / tKhata) * 100)) : 0;

      const formatTargetK = (amt) => {
        const n = Number(amt) || 0;
        if (n >= 1000) {
          const kVal = n / 1000;
          return (Number.isInteger(kVal) ? kVal : Number(kVal.toFixed(1))) + 'k';
        }
        return '₹' + n.toLocaleString('hi-IN');
      };
      const targetKLabel = formatTargetK(masterTarget);

      radarContainer.innerHTML = `
        <!-- Dual Gauges Grid: Gauge 1 (Your Target) + Gauge 2 (Team Target: Xk = 0) -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 235px), 1fr)); gap:12px; margin-bottom:14px;">
          <!-- Gauge 1: Your Target (Dark Black Prominent Card Header) -->
          <div id="acRadarSpeedometerCard" style="background:#ffffff; border:2.5px solid #000000; border-radius:14px; padding:14px 12px; text-align:center; box-shadow:0 6px 18px rgba(0,0,0,0.10);">
            <div onclick="window.AarogyamETailer.openRadarTargetModal()" style="cursor:pointer; background:#0f172a; color:#ffffff; border-radius:10px; padding:9px 12px; margin-bottom:10px; font-size:0.96rem; font-weight:900; letter-spacing:0.2px; box-shadow:0 3px 10px rgba(15,23,42,0.28);" title="क्लिक कर मासिक लक्ष्य सेट/एडिट करें">
              🎯 Your Target: ₹${masterTarget.toLocaleString('hi-IN')}
            </div>
            <div style="max-width:240px; margin:0 auto; position:relative;">
              <svg width="240" height="135" viewBox="0 0 240 140" style="width:100%; max-width:240px; height:135px; display:block; margin:0 auto; overflow:visible;">
                <path d="M 30 125 A 90 90 0 0 1 210 125" fill="none" stroke="#e2e8f0" stroke-width="16" stroke-linecap="round"/>
                <path d="M 30 125 A 90 90 0 0 1 165 47" fill="none" stroke="#22c55e" stroke-width="16" stroke-linecap="round"/>
                <path d="M 165 47 A 90 90 0 0 1 198 80" fill="none" stroke="#f97316" stroke-width="16"/>
                <path d="M 198 80 A 90 90 0 0 1 210 125" fill="none" stroke="#0f172a" stroke-width="16" stroke-linecap="round"/>
                <line x1="120" y1="125" x2="120" y2="40" stroke="${needleColor}" stroke-width="5" stroke-linecap="round"
                  style="transform: rotate(${needleDeg}deg); transform-origin: 120px 125px; transition: transform 1.2s cubic-bezier(0.34, 1.56, 0.64, 1);"/>
                <circle cx="120" cy="125" r="10" fill="#0f172a" stroke="#ffffff" stroke-width="3"/>
              </svg>
            </div>
            <div style="margin-top:-4px;">
              <div onclick="window.AarogyamETailer.openAchievedBreakdownModal()"
                style="cursor:pointer; display:inline-block; padding:7px 14px; border-radius:12px; background:#f8fafc; border:1.5px solid #0f172a;"
                title="क्लिक करके देखें यह पैसा कहाँ से आया है">
                <div style="font-size:1.50rem; font-weight:900; color:#0f172a; line-height:1.2;">
                  ₹${totalAchieved.toLocaleString('hi-IN')}
                  <span style="font-size:0.95rem; font-weight:900; color:${zoneTextColor};">(${overallPct}%)</span>
                </div>
                <div style="font-size:0.75rem; font-weight:800; color:#0052cc; margin-top:2px;">
                  कुल वास्तविक प्राप्ति • <span style="text-decoration:underline;">🔍 हिसाब देखें</span>
                </div>
              </div>
              <div style="margin-top:8px;">
                <span style="display:inline-block; font-size:0.78rem; font-weight:900; background:${zoneBadgeBg}; color:${zoneTextColor}; border:1.5px solid ${zoneTextColor}; padding:3px 12px; border-radius:20px;">
                  ${zoneTitle}
                </span>
              </div>
              <div style="margin-top:8px; font-size:0.75rem; font-weight:900; color:${achGapBarColor};">
                ${achGapText}
              </div>
              <div style="margin-top:12px; padding-top:10px; border-top:1.5px dashed #cbd5e1; display:flex; align-items:center; justify-content:center; gap:8px; flex-wrap:wrap;">
                <button type="button" id="btnOpenMyAccountModal" onclick="event.stopPropagation(); window.AarogyamTeamNetwork && window.AarogyamTeamNetwork.openMyAccountModal()"
                  style="background:#047857; color:#ffffff; font-weight:800; font-size:0.80rem; padding:7px 12px; border-radius:8px; border:1.5px solid #064e3b; cursor:pointer; box-shadow:0 2px 6px rgba(4,120,87,0.28); display:inline-flex; align-items:center; gap:5px;">
                  <span>💼</span> <span>My Account</span>
                </button>
                <button type="button" id="btnOpenMonthlyTargetModal" onclick="event.stopPropagation(); window.AarogyamETailer.openRadarTargetModal()"
                  style="background:#0f172a; color:#ffffff; font-weight:900; font-size:0.80rem; padding:7px 12px; border-radius:8px; border:2px solid #000000; cursor:pointer; box-shadow:0 2px 6px rgba(15,23,42,0.25); display:inline-flex; align-items:center; gap:4px;">
                  <span>⚙️</span> <span>मासिक लक्ष्य सेट करें</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Gauge 2: Team Target (Center-Zero Live Balance Meter, Clickable -> Member List) -->
          <div id="acRadarTeamBalanceCard" onclick="window.AarogyamETailer.toggleAllocatedTargetsList()"
            style="background:#ffffff; border:2px solid #0052cc; border-radius:14px; padding:14px 12px; text-align:center; cursor:pointer; box-shadow:0 4px 14px rgba(0,82,204,0.08);"
            title="क्लिक करके नीचे देखें कि किस साथी ने कितना टारगेट दिया है">
            <div style="background:#eff6ff; border:1.5px solid #93c5fd; color:#0f172a; border-radius:10px; padding:8px 12px; margin-bottom:10px; font-size:0.90rem; font-weight:900;">
              ⚡ Team Target (Working Team 2): ₹${allocatedTarget.toLocaleString('hi-IN')}
            </div>
            <div style="max-width:240px; margin:0 auto; position:relative;">
              <svg width="240" height="140" viewBox="0 0 240 145" style="width:100%; max-width:240px; height:140px; display:block; margin:0 auto; overflow:visible;">
                <!-- Left Arc (-100% to -1%: RED = कम आवंटन) -->
                <path d="M 30 125 A 90 90 0 0 1 120 35" fill="none" stroke="#ef4444" stroke-width="16" stroke-linecap="round"/>
                <!-- Right Arc 1 (0 to +20%: GREEN = लक्ष्य पूरा) -->
                <path d="M 120 35 A 90 90 0 0 1 165 47" fill="none" stroke="#22c55e" stroke-width="16"/>
                <!-- Right Arc 2 (+21% to +50%: ORANGE = ऑरेंज हिट) -->
                <path d="M 165 47 A 90 90 0 0 1 198 80" fill="none" stroke="#f97316" stroke-width="16"/>
                <!-- Right Arc 3 (>+50%: BLACK = ब्लैक डायमंड टीम पावर) -->
                <path d="M 198 80 A 90 90 0 0 1 210 125" fill="none" stroke="#0f172a" stroke-width="16" stroke-linecap="round"/>
                <!-- Scale labels (- Left Red, 0 Center Green, + Right Green/Orange/Black) -->
                <text x="18" y="138" font-size="11" font-weight="900" fill="#dc2626">- कम</text>
                <text x="120" y="21" text-anchor="middle" font-size="11" font-weight="900" fill="#15803d">${targetKLabel} = 0</text>
                <text x="218" y="138" text-anchor="end" font-size="11" font-weight="900" fill="#0f172a">+ पावर</text>
                <circle cx="120" cy="35" r="5" fill="#16a34a" stroke="#ffffff" stroke-width="2"/>
                <!-- Dynamic Needle (0° straight up, Left = negative, Right = positive) -->
                <line x1="120" y1="125" x2="120" y2="42" stroke="${balNeedleColor}" stroke-width="5" stroke-linecap="round"
                  style="transform: rotate(${balanceNeedleDeg}deg); transform-origin: 120px 125px; transition: transform 1.2s cubic-bezier(0.34, 1.56, 0.64, 1);"/>
                <circle cx="120" cy="125" r="10" fill="#0052cc" stroke="#ffffff" stroke-width="3"/>
              </svg>
            </div>
            <div style="margin-top:-6px;">
              <div style="display:inline-block; padding:6px 14px; border-radius:12px; background:#eff6ff; border:1.5px solid #93c5fd;">
                <div style="font-size:1.38rem; font-weight:900; color:#0f172a; line-height:1.2;">
                  ₹${liveTeamProgress.toLocaleString('hi-IN')}
                  <span style="font-size:0.95rem; font-weight:900; color:${balZoneColor};">(${allocDiffPct >= 0 ? '+' + allocDiffPct : allocDiffPct}%)</span>
                </div>
                <div style="font-size:0.74rem; font-weight:800; color:#1e40af; margin-top:2px;">
                  टीम टारगेट: ₹${allocatedTarget.toLocaleString('hi-IN')} • लाइव अचीव: ₹${totalAchieved.toLocaleString('hi-IN')}
                </div>
              </div>
              <div style="margin-top:8px;">
                <span style="display:inline-block; font-size:0.78rem; font-weight:900; background:${balZoneBg}; color:${balZoneColor}; border:1.5px solid ${balZoneColor}; padding:3px 12px; border-radius:20px;">
                  ${balZoneTitle}
                </span>
              </div>
              <div style="margin-top:7px; font-size:0.73rem; font-weight:800; color:#334155; line-height:1.35;">
                ${balHintText}
              </div>
              <div style="margin-top:6px; font-size:0.76rem; font-weight:900; color:#0052cc; text-decoration:underline;">
                👥 क्लिक करके सभी ${allocatedContactCount} साथियों के टारगेट नाम-वार देखें 👇
              </div>
            </div>
          </div>
        </div>

        <!-- Target Allocation & Achievement 4-Cards Grid (User Requested!) -->
        <div id="acRadarAllocationGrid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:10px; margin-bottom:12px;">
          <!-- Card 1: Master Target -->
          <div style="background:#ffffff; border:2px solid #7e22ce; border-radius:10px; padding:10px; text-align:center;">
            <div style="font-size:0.74rem; color:#7e22ce; font-weight:800;">🎯 मास्टर टारगेट</div>
            <div style="font-size:1.15rem; font-weight:900; color:#7e22ce; margin-top:2px;">₹${masterTarget.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.70rem; color:#475569; font-weight:700;">कुल तय लक्ष्य</div>
          </div>

          <!-- Card 2: Total Achieved (Clickable Breakdown) -->
          <div onclick="window.AarogyamETailer.openAchievedBreakdownModal()" 
            style="background:#f0fdf4; border:2px solid #16a34a; border-radius:10px; padding:10px; text-align:center; cursor:pointer;"
            title="क्लिक करके प्राप्ति का पूरा विवरण देखें">
            <div style="font-size:0.74rem; color:#15803d; font-weight:800; display:flex; align-items:center; justify-content:center; gap:3px;">
              <span>🏆 कुल अचीव्ड</span> <span style="font-size:0.65rem; text-decoration:underline;">🔍</span>
            </div>
            <div style="font-size:1.15rem; font-weight:900; color:#15803d; margin-top:2px;">₹${totalAchieved.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.70rem; color:#166534; font-weight:700;">हासिल प्राप्ति (${overallPct}%)</div>
          </div>

          <!-- Card 3: Allocated Target (Clickable List) -->
          <div onclick="window.AarogyamETailer.toggleAllocatedTargetsList()"
            style="background:#ffffff; border:2px solid #0052cc; border-radius:10px; padding:10px; text-align:center; cursor:pointer;"
            title="क्लिक करके टारगेट दिए गए सभी संपर्कों की सूची देखें">
            <div style="font-size:0.74rem; color:#0052cc; font-weight:800; display:flex; align-items:center; justify-content:center; gap:3px;">
              <span>📝 संपर्कों पर आवंटित</span> <span style="font-size:0.65rem; text-decoration:underline;">🔍</span>
            </div>
            <div style="font-size:1.15rem; font-weight:900; color:#0052cc; margin-top:2px;">₹${allocatedTarget.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.70rem; color:#475569; font-weight:700;">टीम/ग्राहकों पर चढ़ा टारगेट</div>
          </div>

          <!-- Card 4: Remaining Target Gap -->
          <div style="background:#ffffff; border:2px solid ${remainingSalesGap > 0 ? '#ea580c' : '#16a34a'}; border-radius:10px; padding:10px; text-align:center;">
            <div style="font-size:0.74rem; color:${remainingSalesGap > 0 ? '#c2410c' : '#15803d'}; font-weight:800;">${remainingSalesGap > 0 ? '⚠️ बाकी टारगेट गैप' : '🎉 100% लक्ष्य हासिल'}</div>
            <div style="font-size:1.15rem; font-weight:900; color:${remainingSalesGap > 0 ? '#ea580c' : '#16a34a'}; margin-top:2px;">₹${remainingSalesGap.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.70rem; color:#475569; font-weight:700;">${remainingSalesGap > 0 ? 'लक्ष्य पूरा करने को बाकी' : 'शानदार उपलब्धि'}</div>
          </div>

          <!-- Card 5: Retail Target & Achieved (Shows Allocation & Opens Consumer Breakdown) -->
          <div onclick="window.AarogyamETailer.toggleAllocatedTargetsList()"
            style="background:#f0fdf4; border:2px solid #16a34a; border-radius:10px; padding:10px; text-align:center; cursor:pointer;"
            title="क्लिक कर देखें Retail टारगेट किस-किस कंज्यूमर में बंटा है">
            <div style="font-size:0.74rem; color:#15803d; font-weight:800;">🛍️ Retail टारगेट 🔍</div>
            <div style="font-size:1.12rem; font-weight:900; color:#15803d; margin-top:2px;">₹${unified.retailTarget.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.68rem; color:#0f172a; font-weight:800;">🏆 अचीव: ₹${unified.retailAchieved.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.64rem; color:#047857; font-weight:700;">आवंटित: ₹${(unified.retailAllocated || 0).toLocaleString('hi-IN')}</div>
          </div>

          <!-- Card 6: G1 Target & Achieved -->
          <div onclick="window.AarogyamTeamNetwork && window.AarogyamTeamNetwork.openGenerationTreeModal && window.AarogyamTeamNetwork.openGenerationTreeModal()"
            style="background:#eff6ff; border:2px solid #2563eb; border-radius:10px; padding:10px; text-align:center; cursor:pointer;"
            title="क्लिक कर Generation Tree में G1 देखें">
            <div style="font-size:0.74rem; color:#1d4ed8; font-weight:800;">🌱 G1 टारगेट</div>
            <div style="font-size:1.12rem; font-weight:900; color:#1d4ed8; margin-top:2px;">₹${unified.g1Target.toLocaleString('hi-IN')}</div>
            <div style="font-size:0.72rem; color:#0f172a; font-weight:800;">🏆 अचीव: ₹${unified.g1Achieved.toLocaleString('hi-IN')}</div>
          </div>
        </div>

        <!-- Target Progress & Allocation Status Banner -->
        <div style="background:${remainingSalesGap > 0 ? '#fffbeb' : '#f0fdf4'}; border:1.5px solid ${remainingSalesGap > 0 ? '#f59e0b' : '#22c55e'}; border-radius:10px; padding:10px 12px; margin-bottom:14px;">
          <span style="font-size:0.82rem; font-weight:900; color:${remainingSalesGap > 0 ? '#9a3412' : '#166534'}; display:block; line-height:1.45;">
            ${remainingSalesGap > 0
          ? `🎯 <strong>मासिक लक्ष्य स्थिति:</strong> कुल लक्ष्य ₹${masterTarget.toLocaleString('hi-IN')} में से <strong>₹${totalAchieved.toLocaleString('hi-IN')} (${overallPct}%)</strong> हासिल हुआ है। लक्ष्य पूरा करने के लिए अभी <strong>₹${remainingSalesGap.toLocaleString('hi-IN')}</strong> बाकी है।`
          : `🎉 <strong>बधाई!</strong> आपने अपना 100% मासिक टर्नओवर लक्ष्य (${overallPct}%) सफलतापूर्वक पूरा कर लिया है!`}
            ${unallocatedGap > 0
          ? `<br><span style="font-size:0.75rem; color:#b45309; font-weight:800;">⚠️ संपर्कों पर ₹${allocatedTarget.toLocaleString('hi-IN')} आवंटित है (₹${unallocatedGap.toLocaleString('hi-IN')} का आवंटन शेष है)।</span>`
          : ''}
          </span>
        </div>

        <!-- Sub-Meters Progress Grid (Mapped: Consumer/Retail, G1, Team 2 Working, Team 1 Power + Daily Activity) -->
        <div style="font-size:0.86rem; font-weight:900; color:#0f172a; margin-bottom:8px; display:flex; align-items:center; gap:6px;">
          <span>⚡ Consumer, G1 व Team प्रोग्रेस सब-मीटर (लाइव मैपिंग):</span>
        </div>
        <div id="acRadarSubMetersGrid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(135px, 1fr)); gap:9px; margin-bottom:14px;">
          <div onclick="window.AarogyamETailer.toggleAllocatedTargetsList()" style="cursor:pointer; background:#f0fdf4; border:1.5px solid #16a34a; border-radius:10px; padding:9px;">
            <div style="display:flex; justify-content:space-between; font-size:0.74rem; font-weight:900; color:#15803d; margin-bottom:4px;">
              <span>🛍️ Consumer/Retail</span>
              <span>${unified.retailTarget > 0 ? Math.min(200, Math.round((unified.retailAchieved / unified.retailTarget) * 100)) : 0}%</span>
            </div>
            <div style="height:8px; background:#dcfce7; border-radius:4px; overflow:hidden;">
              <div style="height:100%; width:${Math.min(100, unified.retailTarget > 0 ? Math.round((unified.retailAchieved / unified.retailTarget) * 100) : 0)}%; background:#16a34a;"></div>
            </div>
            <div style="font-size:0.70rem; color:#14532d; font-weight:800; margin-top:4px;">₹${unified.retailAchieved.toLocaleString('hi-IN')} / ₹${unified.retailTarget.toLocaleString('hi-IN')}</div>
          </div>

          <div onclick="window.AarogyamTeamNetwork && window.AarogyamTeamNetwork.openGenerationTreeModal && window.AarogyamTeamNetwork.openGenerationTreeModal()" style="cursor:pointer; background:#eff6ff; border:1.5px solid #2563eb; border-radius:10px; padding:9px;">
            <div style="display:flex; justify-content:space-between; font-size:0.74rem; font-weight:900; color:#1d4ed8; margin-bottom:4px;">
              <span>🌱 G1 (Direct)</span>
              <span>${unified.g1Target > 0 ? Math.min(200, Math.round((unified.g1Achieved / unified.g1Target) * 100)) : 0}%</span>
            </div>
            <div style="height:8px; background:#dbeafe; border-radius:4px; overflow:hidden;">
              <div style="height:100%; width:${Math.min(100, unified.g1Target > 0 ? Math.round((unified.g1Achieved / unified.g1Target) * 100) : 0)}%; background:#2563eb;"></div>
            </div>
            <div style="font-size:0.70rem; color:#1e3a8a; font-weight:800; margin-top:4px;">₹${unified.g1Achieved.toLocaleString('hi-IN')} / ₹${unified.g1Target.toLocaleString('hi-IN')}</div>
          </div>

          <div onclick="window.AarogyamTeamNetwork && window.AarogyamTeamNetwork.openTeamSideListModal && window.AarogyamTeamNetwork.openTeamSideListModal('team_2','target')" style="cursor:pointer; background:#ecfeff; border:1.5px solid #0891b2; border-radius:10px; padding:9px;">
            <div style="display:flex; justify-content:space-between; font-size:0.74rem; font-weight:900; color:#0e7490; margin-bottom:4px;">
              <span>⚡ Team 2 (Working)</span>
              <span>${unified.cloudT2Target > 0 ? Math.min(200, Math.round((unified.cloudT2Ach / unified.cloudT2Target) * 100)) : 0}%</span>
            </div>
            <div style="height:8px; background:#cffafe; border-radius:4px; overflow:hidden;">
              <div style="height:100%; width:${Math.min(100, unified.cloudT2Target > 0 ? Math.round((unified.cloudT2Ach / unified.cloudT2Target) * 100) : 0)}%; background:#0891b2;"></div>
            </div>
            <div style="font-size:0.70rem; color:#155e75; font-weight:800; margin-top:4px;">₹${unified.cloudT2Ach.toLocaleString('hi-IN')} / ₹${unified.cloudT2Target.toLocaleString('hi-IN')}</div>
          </div>

          <div onclick="window.AarogyamTeamNetwork && window.AarogyamTeamNetwork.openTeamSideListModal && window.AarogyamTeamNetwork.openTeamSideListModal('team_1','target')" style="cursor:pointer; background:#fffbeb; border:1.5px solid #d97706; border-radius:10px; padding:9px;">
            <div style="display:flex; justify-content:space-between; font-size:0.74rem; font-weight:900; color:#b45309; margin-bottom:4px;">
              <span>💪 T1 (Power अलग)</span>
              <span>${unified.cloudT1Target > 0 ? Math.min(200, Math.round((unified.cloudT1Ach / unified.cloudT1Target) * 100)) : 0}%</span>
            </div>
            <div style="height:8px; background:#fef3c7; border-radius:4px; overflow:hidden;">
              <div style="height:100%; width:${Math.min(100, unified.cloudT1Target > 0 ? Math.round((unified.cloudT1Ach / unified.cloudT1Target) * 100) : 0)}%; background:#d97706;"></div>
            </div>
            <div style="font-size:0.70rem; color:#78350f; font-weight:800; margin-top:4px;">₹${unified.cloudT1Ach.toLocaleString('hi-IN')} / ₹${unified.cloudT1Target.toLocaleString('hi-IN')}</div>
          </div>

          <div style="background:#f8fafc; border:1.5px solid #cbd5e1; border-radius:10px; padding:9px;">
            <div style="display:flex; justify-content:space-between; font-size:0.74rem; font-weight:900; color:#0f172a; margin-bottom:4px;">
              <span>💰 कुल Watch</span>
              <span>${overallPct}%</span>
            </div>
            <div style="height:8px; background:#e2e8f0; border-radius:4px; overflow:hidden;">
              <div style="height:100%; width:${Math.min(100, overallPct)}%; background:#0f172a;"></div>
            </div>
            <div style="font-size:0.70rem; color:#475569; font-weight:800; margin-top:4px;">₹${totalAchieved.toLocaleString('hi-IN')} / ₹${masterTarget.toLocaleString('hi-IN')}</div>
          </div>

          <div style="background:#f8fafc; border:1.5px solid #cbd5e1; border-radius:10px; padding:9px;">
            <div style="display:flex; justify-content:space-between; font-size:0.74rem; font-weight:900; color:#0f172a; margin-bottom:4px;">
              <span>📞 आज कॉल / WA</span>
              <span>${todayCalls} / ${todayWa}</span>
            </div>
            <div style="height:8px; background:#e2e8f0; border-radius:4px; overflow:hidden;">
              <div style="height:100%; width:${Math.min(100, Math.round(((callPct + waPct) / 2)))}%; background:#16a34a;"></div>
            </div>
            <div style="font-size:0.70rem; color:#475569; font-weight:800; margin-top:4px;">${todayCalls} कॉल • ${todayWa} WA • ${teamJoins} टीम</div>
          </div>

          <div style="background:#f8fafc; border:1.5px solid #cbd5e1; border-radius:10px; padding:9px;">
            <div style="display:flex; justify-content:space-between; font-size:0.74rem; font-weight:900; color:#0f172a; margin-bottom:4px;">
              <span>💳 रिकवरी</span>
              <span>${khataPct}%</span>
            </div>
            <div style="height:8px; background:#e2e8f0; border-radius:4px; overflow:hidden;">
              <div style="height:100%; width:${Math.min(100, khataPct)}%; background:#dc2626;"></div>
            </div>
            <div style="font-size:0.70rem; color:#475569; font-weight:800; margin-top:4px;">₹${totalKbGot.toLocaleString('hi-IN')} / ₹${cleanNum(radarTargets.khataTarget, 25000).toLocaleString('hi-IN')}</div>
          </div>
        </div>
      `;
      if (isAllocatedTargetsListOpen) renderAllocatedTargetsList();
    }

    if (!box) return;

    const consumerAutoshipTarget = unified.consumerAutoshipTarget;
    const workingTeamAutoAmt = unified.workingTeamAutoAmt;

    // Field expenses & extra field income from Cashflow
    const cfList = (typeof getLocalCashflow === 'function') ? getLocalCashflow() : [];
    let allTotalExp = 0;
    let allTotalFieldIncome = 0;
    cfList.forEach(c => {
      const isExp = c.is_expense !== undefined
        ? Boolean(c.is_expense)
        : (c.type !== 'income' && c.type !== 'retail' && c.type !== 'discount' && c.type !== 'income_other');
      const amt = Number(c.amount) || 0;
      if (isExp) allTotalExp += amt;
      else allTotalFieldIncome += amt;
    });

    const calcState = getIncomeCalcState(unified.retailAutoCalcAmt);
    if (!calcState.manualWeeks) calcState.weeks[0] = unified.retailAutoCalcAmt;
    if (!calcState.manualPower) calcState.powerTeam = unified.cloudPowerTeam;
    if (!calcState.manualGen) calcState.genBiz = unified.cloudGenBiz;
    const metrics = computeNetsurfIncomeMetrics(calcState, workingTeamAutoAmt, allTotalExp, allTotalFieldIncome);

    // Avoid rebuilding input DOM if user is currently typing inside an input/select (allow button clicks like + Week / Remove)
    const activeTag = document.activeElement ? document.activeElement.tagName : '';
    if (!forceRebuildCalc && document.activeElement && box.contains(document.activeElement) && (activeTag === 'INPUT' || activeTag === 'SELECT') && document.getElementById('calcGrossOut')) {
      syncIncomeCalcDOMMetrics(metrics, consumerAutoshipTarget, workingTeamAutoAmt, allTotalExp, allTotalFieldIncome);
      return;
    }

    const weeksCount = Math.min(4, Math.max(1, Number(calcState.weeksCount) || 1));
    let weekRowsHtml = '';
    for (let i = 0; i < weeksCount; i++) {
      const wVal = Number(calcState.weeks[i] || 0);
      const wRes = metrics.weekResults[i];
      weekRowsHtml += `
        <div style="display:grid; grid-template-columns:1fr auto; gap:8px; align-items:center; background:#ffffff; border:1.5px solid #16a34a; border-radius:10px; padding:8px 10px; box-shadow:0 2px 6px rgba(22,163,74,0.08);">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px; gap:6px;">
              <label style="font-size:0.80rem; font-weight:900; color:#065f46;">Week ${i + 1} (Sat–Fri):</label>
              <span id="calcRetailWeekPct_${i}" style="font-size:0.74rem; font-weight:900; padding:2px 8px; border-radius:10px; background:#15803d; color:#ffffff;">
                ${wRes.pct}%
              </span>
            </div>
            <input type="number" min="0" step="100" id="calcRetailWeekInput_${i}" value="${wVal || ''}" placeholder="₹ 0"
              oninput="window.AarogyamETailer.updateRetailWeekValue(${i}, this.value)"
              onchange="window.AarogyamETailer.updateRetailWeekValue(${i}, this.value)"
              style="width:100%; padding:8px 10px; border:1.5px solid #15803d; border-radius:7px; font-weight:900; font-size:0.96rem; color:#000000; background:#f0fdf4; box-sizing:border-box; outline:none;">
          </div>
          <div style="text-align:right; min-width:96px;">
            <div style="font-size:0.70rem; font-weight:800; color:#047857;">Retail Income</div>
            <div id="calcRetailWeekOut_${i}" style="font-size:1.08rem; font-weight:900; color:#15803d;">➔ ₹${wRes.income.toLocaleString('hi-IN')}</div>
            ${i > 0 ? `<button type="button" onclick="window.AarogyamETailer.removeRetailCalcWeek(${i})" style="margin-top:3px; background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; border-radius:5px; padding:2px 7px; font-size:0.70rem; font-weight:900; cursor:pointer;">हटाएं ✕</button>` : ''}
          </div>
        </div>
      `;
    }

    box.innerHTML = `
      <div class="growth-projection-card" style="background:#ffffff; border:2.5px solid #0f172a; border-radius:16px; padding:14px; box-shadow:0 6px 20px rgba(15,23,42,0.12); margin-bottom:16px;">
        <div style="background:linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color:#ffffff; border-radius:10px; padding:10px 14px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div style="font-weight:900; font-size:1.04rem; display:flex; align-items:center; gap:7px;">
            <span>💼</span> <span>Your Netsurf Income Calculator</span>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <button type="button" onclick="window.AarogyamETailer.resetIncomeCalcAutoSync()"
              style="background:#eff6ff; color:#1d4ed8; border:1.5px solid #3b82f6; border-radius:10px; padding:3px 9px; font-size:0.70rem; font-weight:900; cursor:pointer;"
              title="Retail, Generation व Team डेटा को वापस लाइव ऑटो-सिंक करें">🔄 ऑटो सिंक</button>
            <span style="font-size:0.74rem; font-weight:900; background:#fde047; color:#0f172a; padding:3px 10px; border-radius:12px;">
              Sat ➔ Fri Closing
            </span>
          </div>
        </div>

        <!-- 1. RETAIL INCOME (Emerald Green Card) -->
        <div id="calcRetailCard" style="background:#ecfdf5; border:2px solid #16a34a; border-radius:12px; padding:12px; margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
            <span style="background:#15803d; color:#ffffff; padding:5px 12px; border-radius:8px; font-size:0.88rem; font-weight:900;">
              1. Retail Income (Consumer + Auto Shipping)
            </span>
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              ${consumerAutoshipTarget > 0 ? `
                <button type="button" onclick="window.AarogyamETailer.fillConsumerTargetIntoWeek1()"
                  style="background:#ffffff; color:#15803d; border:1.5px solid #15803d; border-radius:7px; padding:5px 9px; font-size:0.74rem; font-weight:900; cursor:pointer;">
                  📥 टारगेट भरें (₹${consumerAutoshipTarget.toLocaleString('hi-IN')})
                </button>
              ` : ''}
              ${weeksCount < 4 ? `
                <button type="button" onclick="window.AarogyamETailer.addRetailCalcWeek()"
                  style="background:#0f172a; color:#ffffff; border:none; border-radius:7px; padding:5px 10px; font-size:0.75rem; font-weight:900; cursor:pointer;">
                  + Week जोड़ें (${weeksCount}/4)
                </button>
              ` : ''}
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:9px;">
            ${weekRowsHtml}
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; background:#15803d; color:#ffffff; border-radius:9px; padding:9px 12px;">
            <span id="calcRetailTotalLabel" style="font-size:0.86rem; font-weight:900;">कुल Retail Income (Week 1–${weeksCount}):</span>
            <strong id="calcRetailTotalOut" style="font-size:1.15rem; font-weight:900; color:#fde047;">₹${metrics.retailTotal.toLocaleString('hi-IN')}</strong>
          </div>
        </div>

        <!-- 2. GENERATION INCOME (Royal Blue Card) -->
        <div id="calcGenCard" style="background:#eff6ff; border:2px solid #2563eb; border-radius:12px; padding:12px; margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:10px;">
            <span style="background:#1d4ed8; color:#ffffff; padding:5px 12px; border-radius:8px; font-size:0.88rem; font-weight:900;">
              2. Generation Income
            </span>
            <span id="calcGenSlabBadge" style="font-size:0.80rem; font-weight:900; padding:4px 11px; border-radius:12px; background:#1d4ed8; color:#fde047;">
              ${metrics.genPct}% स्लैब
            </span>
          </div>
          <div style="display:grid; grid-template-columns:1fr auto; gap:10px; align-items:center; background:#ffffff; border:1.5px solid #2563eb; border-radius:10px; padding:9px 10px;">
            <div>
              <label style="display:block; font-size:0.78rem; font-weight:900; color:#1e3a8a; margin-bottom:4px;">अपना बिज़नेस टर्नओवर (₹):</label>
              <input type="number" min="0" step="500" id="calcGenBizInput" value="${calcState.genBiz || ''}" placeholder="₹ 0"
                oninput="window.AarogyamETailer.updateGenBizValue(this.value)"
                style="width:100%; padding:8px 10px; border:1.5px solid #1d4ed8; border-radius:7px; font-weight:900; font-size:0.96rem; color:#000000; background:#f8fafc; box-sizing:border-box; outline:none;">
            </div>
            <div style="text-align:right; min-width:98px;">
              <div style="font-size:0.70rem; font-weight:800; color:#1e40af;">Generation आय</div>
              <div id="calcGenOut" style="font-size:1.15rem; font-weight:900; color:#1d4ed8;">➔ ₹${metrics.genIncome.toLocaleString('hi-IN')}</div>
            </div>
          </div>
        </div>

        <!-- 3. TEAM COMMISSION (Purple + Amber Power Team vs Working Team WT Card) -->
        <div id="calcTeamCard" style="background:#faf5ff; border:2px solid #7c3aed; border-radius:12px; padding:12px; margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
            <span style="background:#6d28d9; color:#ffffff; padding:5px 12px; border-radius:8px; font-size:0.88rem; font-weight:900;">
              3. Team Commission
            </span>
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <label style="font-size:0.80rem; font-weight:900; color:#4c1d95;">% चुनें (सेव):</label>
              <select id="calcTeamPctSelect" onchange="window.AarogyamETailer.updateTeamCalcPct(this.value)"
                style="padding:6px 10px; border:2px solid #6d28d9; border-radius:8px; font-weight:900; font-size:0.84rem; background:#ffffff; color:#000000; outline:none;">
                <option value="3" ${Number(calcState.teamPct) === 3 ? 'selected' : ''}>3% (3+3 = 6%)</option>
                <option value="4" ${Number(calcState.teamPct) === 4 ? 'selected' : ''}>4% (4+4 = 8%)</option>
                <option value="5" ${Number(calcState.teamPct) === 5 ? 'selected' : ''}>5% (5+5 = 10%)</option>
              </select>
              <button type="button" onclick="window.AarogyamETailer.updateTeamCalcPct('auto')"
                title="कुल आय (>25k: 4%, >50k: 5%, डिफ़ॉल्ट 3%) के अनुसार ऑटो सेट करें"
                style="padding:5px 8px; border-radius:7px; border:1.5px solid #6d28d9; background:${!calcState.teamPctManual ? '#6d28d9' : '#ffffff'}; color:${!calcState.teamPctManual ? '#ffffff' : '#4c1d95'}; font-size:0.72rem; font-weight:900; cursor:pointer;">🤖 ऑटो</button>
            </div>
          </div>
          <div style="font-size:0.70rem; font-weight:800; color:#5b21b6; background:#ede9fe; border-radius:7px; padding:5px 9px; margin-bottom:8px;">
            ${calcState.teamPctManual ? `🔒 स्वयं सेट स्लैब: <b>${calcState.teamPct}%</b> (बदलने तक स्थायी)` : `🤖 आय अनुसार ऑटो स्लैब: <b>${calcState.teamPct}%</b> (>₹50,000: 5%, >₹25,000: 4%, डिफ़ॉल्ट 3%)`} • साप्ताहिक (शनि–शुक्र) रीटेल आय कुल आय में नहीं जुड़ती।
          </div>

          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:8px; margin-bottom:8px;">
            <div style="background:#fffbeb; border:2px solid #d97706; border-radius:10px; padding:8px 10px;">
              <label style="display:block; font-size:0.78rem; font-weight:900; color:#92400e; margin-bottom:4px;">💪 Power Team (PT) ₹:</label>
              <input type="number" min="0" step="1000" id="calcPowerTeamInput" value="${calcState.powerTeam || ''}" placeholder="PT बिज़नेस लिखें"
                oninput="window.AarogyamETailer.updatePowerTeamValue(this.value)"
                style="width:100%; padding:8px 10px; border:1.5px solid #d97706; border-radius:7px; font-weight:900; font-size:0.96rem; color:#000000; background:#ffffff; box-sizing:border-box; outline:none;">
            </div>
            <div style="background:#ecfeff; border:2px solid #0284c7; border-radius:10px; padding:8px 10px;">
              <div style="font-size:0.78rem; font-weight:900; color:#0369a1; margin-bottom:3px;">⚡ Working Team (WT) ₹:</div>
              <div id="calcWorkingTeamVal" style="font-size:1.15rem; font-weight:900; color:#0c4a6e; padding:4px 0;">₹${workingTeamAutoAmt.toLocaleString('hi-IN')}</div>
              <div style="font-size:0.68rem; font-weight:800; color:#0369a1;">(Target Achieve से ऑटो-लिंक्ड)</div>
            </div>
          </div>

          <div id="calcTeamZeroPtNote" style="display:${Number(calcState.powerTeam) > 0 ? 'none' : 'block'}; background:#fef3c7; border:1.5px solid #d97706; color:#78350f; border-radius:8px; padding:7px 10px; font-size:0.78rem; font-weight:900; margin-bottom:8px;">
            💡 कृपया अपने Power Team (PT) बॉक्स में बिज़नेस दर्ज करें — तभी Team Commission की गणना होगी!
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:8px; font-size:0.76rem; font-weight:900;">
            <div style="background:#f5f3ff; border:1.5px solid #c4b5fd; border-radius:8px; padding:6px 9px; color:#5b21b6; display:flex; justify-content:space-between; align-items:center;">
              <span>🤝 Matching:</span>
              <strong id="calcMatchedOut">₹${(metrics.matchedTurnover || 0).toLocaleString('hi-IN')}</strong>
            </div>
            <div style="background:#fffbeb; border:1.5px solid #fcd34d; border-radius:8px; padding:6px 9px; color:#92400e; display:flex; justify-content:space-between; align-items:center;">
              <span>⚡ बाकी Power CF:</span>
              <strong id="calcRemainingPowerOut">₹${(metrics.remainingPowerCF || 0).toLocaleString('hi-IN')}</strong>
            </div>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; background:#6d28d9; color:#ffffff; border-radius:9px; padding:9px 12px;">
            <span id="calcTeamMatchMeta" style="font-size:0.84rem; font-weight:900;">Team Commission (${calcState.teamPct}%×2 = ${Number(calcState.teamPct) * 2}%):</span>
            <strong id="calcTeamOut" style="font-size:1.15rem; font-weight:900; color:#fde047;">₹${metrics.teamCommission.toLocaleString('hi-IN')}</strong>
          </div>
        </div>

        <!-- 4. FINAL NET PAYOUT & MY ACCOUNT SUMMARY -->
        <div id="calcFinalCard" style="background:#0f172a; color:#ffffff; border-radius:12px; padding:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; border-bottom:1px solid rgba(255,255,255,0.16); padding-bottom:6px; flex-wrap:wrap;">
            <span style="font-size:0.86rem; font-weight:900; color:#fde047;">📊 अंतिम साइकिल पेआउट सारांश</span>
            <button type="button" onclick="window.AarogyamTeamNetwork && window.AarogyamTeamNetwork.openMyAccountModal()"
              style="background:#10b981; color:#ffffff; border:none; border-radius:7px; padding:4px 10px; font-size:0.72rem; font-weight:900; cursor:pointer;">💼 My Account</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:5px; font-size:0.84rem; font-weight:800;">
            <div style="display:flex; justify-content:space-between; background:rgba(22,163,74,0.16); padding:4px 8px; border-radius:6px; border:1px dashed rgba(74,222,128,0.4);">
              <span style="color:#bbf7d0;">🛒 साप्ताहिक Retail लाभ (कुल आय में अलग):</span>
              <span id="calcSumRetail" style="color:#4ade80;">₹${metrics.retailTotal.toLocaleString('hi-IN')} (अलग साप्ताहिक)</span>
            </div>
            <div style="display:flex; justify-content:space-between;">
              <span style="color:#cbd5e1;">• चालू साइकिल अनुमानित शुद्ध आय:</span>
              <span id="calcSumGenTeamNet" style="color:#facc15;">+ ₹${(metrics.netGenTeamPayout || 0).toLocaleString('hi-IN')}</span>
            </div>
            <div style="display:flex; justify-content:space-between;">
              <span style="color:#fde68a;">• बाकी Power Carry-Forward (अगला साइकिल):</span>
              <span id="calcSumRemPower" style="color:#fde047;">₹${(metrics.remainingPowerCF || 0).toLocaleString('hi-IN')}</span>
            </div>
            <div style="display:flex; justify-content:space-between; border-top:1px dashed rgba(255,255,255,0.22); padding-top:5px; margin-top:3px; font-size:0.92rem; font-weight:900;">
              <span>= कुल साइकिल पेआउट:</span>
              <span id="calcGrossOut">₹${metrics.grossIncome.toLocaleString('hi-IN')}</span>
            </div>
            <div style="display:flex; justify-content:space-between; color:#fca5a5;">
              <span>- Field Expenses (खर्च माइनस):</span>
              <span id="calcSumExp">- ₹${allTotalExp.toLocaleString('hi-IN')}</span>
            </div>
            ${allTotalFieldIncome > 0 ? `
              <div style="display:flex; justify-content:space-between; color:#86efac;">
                <span>+ Extra Field Income (अतिरिक्त कमाई):</span>
                <span id="calcSumExtra">+ ₹${allTotalFieldIncome.toLocaleString('hi-IN')}</span>
              </div>
            ` : ''}
            <div style="display:flex; justify-content:space-between; align-items:center; background:#16a34a; color:#ffffff; border-radius:9px; padding:9px 12px; margin-top:6px; font-size:1.05rem; font-weight:900;">
              <span>🏆 YOUR FINAL INCOME</span>
              <span id="calcFinalOut">₹${metrics.finalIncome.toLocaleString('hi-IN')}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Report Download (Permissions-aware)
  function downloadDiaryReport() {
    const perm = diaryGlobalConfig.download_perm || 'all';
    const entries = getLocalDiaryEntries();

    if (entries.length === 0) {
      alert('डाउनलोड हेतु डायरी में कम से कम 1 प्रविष्टि होना आवश्यक है!');
      return;
    }

    // Generate CSV content
    let csv = 'नाम,मोबाइल,गाँव,श्रेणी,स्थिति,बकाया राशि,तारीख\n';
    entries.forEach(e => {
      csv += `"${e.name}","${e.mobile}","${e.place}","${e.need}","${e.type}","${e.due_amount}","${new Date(e.created_at).toLocaleDateString('hi-IN')}"\n`;
    });

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `आरोग्यम_स्मार्ट_डायरी_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('🎉 डायरी रिपोर्ट सफलतापूर्वक डाउनलोड हो गई!', 'success');
  }

  // -------------------------------------------------------------
  // UNIVERSAL 1-CLICK COMPREHENSIVE BACKUP & RESTORE ENGINE (Point 8)
  // -------------------------------------------------------------
  function downloadMasterUniversalBackup() {
    const diary = getLocalDiaryEntries();
    const kb = getKbEntries();

    if (diary.length === 0 && kb.length === 0) {
      alert('डाउनलोड हेतु डायरी या बहीखाता में कम से कम 1 संपर्क या रिकॉर्ड होना आवश्यक है!');
      return;
    }

    // Build comprehensive unified Master Excel CSV with clean Hindi column headers
    let csv = 'क्र.,नाम,मोबाइल नंबर,गाँव / शहर,श्रेणी (Type),टीम स्तर,कस्टम फ़िल्टर टैग,कंपनी / डिस्ट्रीब्यूटर आईडी,🎯 आवंटित टारगेट (₹),🏆 वास्तविक प्राप्ति (₹),💳 खाता बुक बकाया (₹),फॉलो-अप स्थिति,मुख्य रुचि / उत्पाद,अंतिम बातचीत व रिमार्क,अगली फॉलो-अप तारीख,पंजीकरण तारीख\n';
    diary.forEach((e, idx) => {
      const lastLog = (e.activity_log && e.activity_log[0]) ? e.activity_log[0] : null;
      const lastRemark = lastLog ? (lastLog.remark || '').replace(/"/g, '""').replace(/[\r\n]+/g, ' ') : '';
      const cFilter = (e.custom_filter || '').replace(/"/g, '""');
      let typeLabel = 'किसान / ग्राहक';
      if (e.type === 'team') typeLabel = 'टीम साथी';
      else if (e.type === 'autoship' || e.is_autoship) typeLabel = 'ऑटो कंज्यूमर (AC)';

      let teamLevel = '-';
      if (e.type === 'team') {
        if (e.team_status === 'core') teamLevel = 'कोर लीडर';
        else if (e.team_status === 'active') teamLevel = 'सक्रिय फील्ड साथी';
        else if (e.team_status === 'joined') teamLevel = 'नया जॉइन';
        else teamLevel = 'नया प्रोस्पेक्ट';
      }

      // Check due amount from Khatabook
      const kbMatch = kb.find(k => (k.customer_mobile && k.customer_mobile.replace(/\D/g, '').slice(-10) === String(e.mobile).replace(/\D/g, '').slice(-10)));
      const due = kbMatch ? (kbMatch.balance_due || kbMatch.due_amount || 0) : (e.due_amount || 0);
      const targetAmt = Number(e.target_amount) || 0;
      const achievedAmt = Number(e.achieved_amount) || 0;
      const fuStatus = e.followup_done ? 'संपन्न (Done)' : 'बाकी (Pending)';

      csv += `"${idx + 1}","${(e.name || '').replace(/"/g, '""')}","${e.mobile}","${(e.place || '').replace(/"/g, '""')}","${typeLabel}","${teamLevel}","${cFilter}","${e.netsurf_id || e.company_id || ''}","${targetAmt}","${achievedAmt}","${due}","${fuStatus}","${(e.need || '').replace(/"/g, '""')}","${lastRemark}","${e.next_followup_date || ''}","${new Date(e.created_at || Date.now()).toLocaleDateString('hi-IN')}"\n`;
    });

    // Pure UTF-8 Excel Blob
    const csvBlob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const csvUrl = URL.createObjectURL(csvBlob);
    const link = document.createElement('a');
    link.href = csvUrl;
    link.download = `आरोग्यम_मास्टर_डायरी_रिपोर्ट_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (typeof showToast === 'function') {
      showToast('📊 1-क्लिक मास्टर एक्सेल शीट (.csv) डाउनलोड हो गई!', 'success');
    }
  }

  function handleBackupFileRestore(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const data = JSON.parse(e.target.result);
        if (!data || (!data.diary_entries && !Array.isArray(data))) {
          alert('अमान्य बैकअप फ़ाइल! कृपया वैध आरोग्यम बैकअप (.json) फ़ाइल चुनें।');
          return;
        }

        const restoredDiary = Array.isArray(data.diary_entries) ? data.diary_entries : (Array.isArray(data) ? data : []);
        if (restoredDiary.length > 0) {
          saveLocalDiaryEntries(restoredDiary);
        }

        if (Array.isArray(data.khatabook_entries) && data.khatabook_entries.length > 0) {
          saveKbEntries(data.khatabook_entries);
        }

        if (Array.isArray(data.custom_filters) && data.custom_filters.length > 0) {
          let curr = getCustomFiltersList();
          data.custom_filters.forEach(f => { if (!curr.includes(f)) curr.push(f); });
          localStorage.setItem(getScopedDiaryKey('AI_CUSTOM_FILTERS'), JSON.stringify(curr));
        }

        if (Array.isArray(data.saved_custom_messages) && data.saved_custom_messages.length > 0) {
          localStorage.setItem(getScopedDiaryKey('AI_SAVED_CUSTOM_MSGS'), JSON.stringify(data.saved_custom_messages));
        }

        if (Array.isArray(data.todo_tasks) && data.todo_tasks.length > 0) {
          localStorage.setItem(getScopedDiaryKey('AI_DIARY_TODO_TASKS'), JSON.stringify(data.todo_tasks));
        }
        markMyTeamCloudDirty();

        alert('✅ बैकअप सफलतापूर्वक रीस्टोर हुआ!\n\n' +
          '• कुल डायरी संपर्क: ' + restoredDiary.length + '\n' +
          '• बहीखाता प्रविष्टियाँ: ' + (data.khatabook_entries?.length || 0) + '\n' +
          'पेज स्वतः रिफ्रेश हो रहा है...');

        location.reload();
      } catch (err) {
        alert('फ़ाइल पढ़ने में त्रुटि: ' + err.message);
      }
    };
    reader.readAsText(file);
  }

  // Income Target Calculator
  function setIncomeTarget(target) {
    currentIncomeTarget = Number(target) || 25000;
    localStorage.setItem('AAROGYAM_INCOME_TARGET', String(currentIncomeTarget));
    document.querySelectorAll('.goal-target-chip').forEach(c => {
      if (Number(c.getAttribute('data-target')) === currentIncomeTarget) {
        c.classList.add('active');
      } else {
        c.classList.remove('active');
      }
    });
    renderIncomeTarget();
  }

  function renderIncomeTarget() {
    const card = document.getElementById('goalResultCard');
    if (!card) return;

    let dailyFarmers = 2;
    let weeklyTeam = 3;
    let dailyNet = Math.round(currentIncomeTarget / 30);

    if (currentIncomeTarget <= 10000) {
      dailyFarmers = 1;
      weeklyTeam = 1;
    } else if (currentIncomeTarget >= 50000) {
      dailyFarmers = 4;
      weeklyTeam = 5;
    }

    card.innerHTML = `
      <div style="font-size:0.85rem; font-weight:900; color:#38bdf8; margin-bottom:8px;">
        🎯 ₹${currentIncomeTarget.toLocaleString('hi-IN')}/माह हेतु आपका दैनिक एक्शन प्लान:
      </div>
      <div style="font-size:0.80rem; color:#e2e8f0; line-height:1.6;">
        <div>🌾 <strong>प्रतिदिन 1-2 किसानों</strong> को फसल सुरक्षा या पशु आहार का डेमो दें।</div>
        <div>🤝 <strong>हफ्ते में ${weeklyTeam} नए साथियों</strong> को आरोग्यम बिज़नेस मॉडल शेयर करें।</div>
        <div style="margin-top:6px; color:#34d399; font-weight:800;">
          💵 दैनिक शुद्ध इन-हैंड बचत लक्ष्य: <strong>₹${dailyNet} / दिन</strong>
        </div>
      </div>
    `;
  }

  function getLocalCashflow() {
    try {
      const mob = getUserMobile();
      const key = mob ? `AAROGYAM_SMART_CASHFLOW_${mob}` : 'AAROGYAM_SMART_CASHFLOW';
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
      return mob ? [] : JSON.parse(localStorage.getItem('AAROGYAM_SMART_CASHFLOW') || '[]');
    } catch (_) {
      return [];
    }
  }

  function saveLocalCashflow(cf) {
    try {
      const mob = getUserMobile();
      const key = mob ? `AAROGYAM_SMART_CASHFLOW_${mob}` : 'AAROGYAM_SMART_CASHFLOW';
      localStorage.setItem(key, JSON.stringify(cf));
      if (!mob) localStorage.setItem('AAROGYAM_SMART_CASHFLOW', JSON.stringify(cf));
      else markMyTeamCloudDirty(mob);
    } catch (_) { }
    if (typeof renderCashflowSummary === 'function') renderCashflowSummary();
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // 1-Tap Daily Field Expense & Earnings Passbook Manager
  function handleCashflowSubmit(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    try {
      const type = document.getElementById('cashflowType')?.value || 'petrol';
      const amt = Number(document.getElementById('cashflowAmount')?.value) || 0;
      const note = (document.getElementById('cashflowNote')?.value || '').trim();

      if (amt <= 0) {
        alert('कृपया वैध ₹ राशि दर्ज करें!');
        return false;
      }

      const typeLabels = {
        'petrol': '⛽ पेट्रोल / यात्रा खर्च',
        'food': '☕ नाश्ता / चाय / भोजन',
        'sample': '🎁 फ्री सैंपल / डेमो दवा',
        'expense_other': '📱 अन्य फील्ड खर्च',
        'retail': '💰 डायरेक्ट रिटेल कमाई',
        'discount': '🏷️ प्रोडक्ट छूट कमाई',
        'income_other': '💵 अन्य नकद कमाई',
        'income': '💰 दैनिक बिक्री कमाई',
        'expense_good': '⛽ ज़रूरी फील्ड खर्च',
        'expense_bad': '⚠️ अन्य खर्च'
      };

      const isExp = type.startsWith('expense') || type === 'petrol' || type === 'food' || type === 'sample';

      const item = {
        id: 'cf_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        type: type,
        is_expense: isExp,
        amount: amt,
        note: note || typeLabels[type] || 'फील्ड लेन-देन',
        date: new Date().toISOString().split('T')[0],
        timestamp: new Date().toISOString()
      };

      const list = getLocalCashflow();
      list.unshift(item);
      saveLocalCashflow(list);

      showToast('✅ ' + (isExp ? 'खर्च' : 'कमाई') + ' पासबुक में सुरक्षित हुआ!', 'success');
      if (document.getElementById('cashflowAmount')) document.getElementById('cashflowAmount').value = '';
      if (document.getElementById('cashflowNote')) document.getElementById('cashflowNote').value = '';

      if (window.AarogyamTeamSecurity && typeof window.AarogyamTeamSecurity.checkFirstTimeOptInPrompt === 'function') {
        setTimeout(() => {
          try { window.AarogyamTeamSecurity.checkFirstTimeOptInPrompt(); } catch (_) { }
        }, 600);
      }
      renderCashflowSummary();
      if (typeof renderGrowthProjection === 'function') renderGrowthProjection();
    } catch (err) {
      console.error('Error saving cashflow:', err);
    }
    return false;
  }

  function deleteCashflowItem(id) {
    if (!confirm('क्या आप वाकई इस लेन-देन को पासबुक से हटाना चाहते हैं?')) return;
    try {
      let list = getLocalCashflow();
      const targetIdStr = String(id || '');
      list = list.filter(c => String(c && c.id) !== targetIdStr);
      saveLocalCashflow(list);
      if (typeof showToast === 'function') showToast('🗑️ लेन-देन सफलतापूर्वक हटा दिया गया!', 'info');
      renderCashflowSummary();
      if (typeof renderGrowthProjection === 'function') renderGrowthProjection();
    } catch (err) {
      console.error('Error deleting cashflow item:', err);
    }
  }

  function renderCashflowSummary() {
    try {
      const histWrap = document.getElementById('cashflowHistoryList');
      if (!histWrap) return;

      const list = getLocalCashflow();
      const todayStr = new Date().toISOString().split('T')[0];
      const thisMonthStr = new Date().toISOString().slice(0, 7);

      let todayIn = 0, todayExp = 0;
      let monthIn = 0, monthExp = 0;
      let monthPetrol = 0, monthFood = 0, monthSample = 0;

      list.forEach(c => {
        const cDate = (c.date || c.timestamp || '').split('T')[0];
        const cMonth = (c.date || c.timestamp || '').slice(0, 7);
        const isExp = c.is_expense !== undefined
          ? Boolean(c.is_expense)
          : (c.type !== 'income' && c.type !== 'retail' && c.type !== 'discount' && c.type !== 'income_other');
        const amt = Number(c.amount) || 0;

        if (cDate === todayStr) {
          if (isExp) todayExp += amt;
          else todayIn += amt;
        }

        if (cMonth === thisMonthStr || !cMonth) {
          if (isExp) {
            monthExp += amt;
            if (c.type === 'petrol' || c.type === 'expense_good') monthPetrol += amt;
            else if (c.type === 'food' || c.type === 'expense_bad') monthFood += amt;
            else if (c.type === 'sample') monthSample += amt;
          } else {
            monthIn += amt;
          }
        }
      });

      const todayNet = todayIn - todayExp;
      const monthNet = monthIn - monthExp;

      const typeIcons = {
        'petrol': '⛽ पेट्रोल/किराया',
        'food': '☕ नाश्ता/खाना',
        'sample': '🎁 फ्री सैंपल दवा',
        'expense_other': '📱 अन्य खर्च',
        'retail': '💰 डायरेक्ट रिटेल कमाई',
        'discount': '🏷️ प्रोडक्ट छूट कमाई',
        'income_other': '💵 अन्य नकद कमाई',
        'income': '💰 बिक्री कमाई',
        'expense_good': '⛽ ज़रूरी खर्च',
        'expense_bad': '⚠️ अन्य खर्च'
      };

      const typeBadgeStyles = {
        'petrol': 'background:#fee2e2; color:#b91c1c; border:1px solid #f87171;',
        'food': 'background:#ffedd5; color:#c2410c; border:1px solid #fb923c;',
        'sample': 'background:#f3e8ff; color:#7e22ce; border:1px solid #c084fc;',
        'expense_other': 'background:#f1f5f9; color:#475569; border:1px solid #94a3b8;',
        'retail': 'background:#dcfce7; color:#15803d; border:1px solid #4ade80;',
        'discount': 'background:#e0f2fe; color:#0369a1; border:1px solid #38bdf8;',
        'income_other': 'background:#ecfdf5; color:#047857; border:1px solid #34d399;',
        'income': 'background:#dcfce7; color:#15803d; border:1px solid #4ade80;',
        'expense_good': 'background:#fee2e2; color:#b91c1c; border:1px solid #f87171;',
        'expense_bad': 'background:#ffedd5; color:#c2410c; border:1px solid #fb923c;'
      };

      histWrap.innerHTML = `
        <!-- Daily & Monthly Passbook Cards -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:10px; margin-bottom:14px;">
          <!-- Card 1: Today Net -->
          <div style="background:#ffffff; border:2px solid ${todayNet >= 0 ? '#16a34a' : '#ef4444'}; border-radius:10px; padding:10px; text-align:center; box-shadow:0 1px 4px rgba(0,0,0,0.05);">
            <div style="font-size:0.74rem; font-weight:800; color:#475569;">📅 आज का शुद्ध हिसाब</div>
            <div style="font-size:1.20rem; font-weight:900; color:${todayNet >= 0 ? '#16a34a' : '#dc2626'}; margin-top:2px;">
              ${todayNet >= 0 ? '+' : ''}₹${todayNet.toLocaleString('hi-IN')}
            </div>
            <div style="font-size:0.68rem; font-weight:700; color:#64748b; margin-top:2px;">
              कमाई: +₹${todayIn.toLocaleString('hi-IN')} | खर्च: -₹${todayExp.toLocaleString('hi-IN')}
            </div>
          </div>

          <!-- Card 2: Month Total Expenses -->
          <div style="background:#ffffff; border:2px solid #dc2626; border-radius:10px; padding:10px; text-align:center; box-shadow:0 1px 4px rgba(0,0,0,0.05);">
            <div style="font-size:0.74rem; font-weight:800; color:#dc2626;">⛽ इस माह कुल फील्ड खर्च</div>
            <div style="font-size:1.20rem; font-weight:900; color:#dc2626; margin-top:2px;">
              -₹${monthExp.toLocaleString('hi-IN')}
            </div>
            <div style="font-size:0.68rem; font-weight:700; color:#64748b; margin-top:2px;">
              पेट्रोल ₹${monthPetrol} • नाश्ता ₹${monthFood} • सैंपल ₹${monthSample}
            </div>
          </div>

          <!-- Card 3: Month Net Savings -->
          <div style="background:#ffffff; border:2px solid ${monthNet >= 0 ? '#0052cc' : '#ea580c'}; border-radius:10px; padding:10px; text-align:center; box-shadow:0 1px 4px rgba(0,0,0,0.05);">
            <div style="font-size:0.74rem; font-weight:800; color:#0052cc;">📖 इस माह शुद्ध बचत पासबुक</div>
            <div style="font-size:1.20rem; font-weight:900; color:${monthNet >= 0 ? '#0052cc' : '#c2410c'}; margin-top:2px;">
              ${monthNet >= 0 ? '+' : ''}₹${monthNet.toLocaleString('hi-IN')}
            </div>
            <div style="font-size:0.68rem; font-weight:700; color:#64748b; margin-top:2px;">
              कुल कमाई (+₹${monthIn}) - कुल खर्च (-₹${monthExp})
            </div>
          </div>
        </div>

        <!-- Passbook Ledger List Header -->
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; border-bottom:1.5px solid #e2e8f0; padding-bottom:6px;">
          <span style="font-size:0.86rem; font-weight:900; color:#0f172a; display:flex; align-items:center; gap:6px;">
            <span>🧾</span> <span>फील्ड खर्च व कमाई पासबुक लेज़र:</span>
          </span>
          <span style="font-size:0.74rem; color:#64748b; font-weight:700;">(कुल ${list.length} प्रविष्टियां)</span>
        </div>

        <!-- Ledger Items -->
        <div style="max-height:360px; overflow-y:auto; -webkit-overflow-scrolling:touch;">
          ${list.length === 0 ? `
            <div style="text-align:center; padding:20px; color:#64748b; font-size:0.84rem; font-weight:700; background:#f8fafc; border:1.5px dashed #cbd5e1; border-radius:10px;">
              📭 अभी तक कोई फील्ड खर्च या कमाई दर्ज नहीं हुई है। ऊपर फॉर्म से पेट्रोल, नाश्ता, फ्री सैंपल या रिटेल कमाई दर्ज करें!
            </div>
          ` : list.slice(0, 30).map(c => {
        const isExp = c.is_expense !== undefined
          ? Boolean(c.is_expense)
          : (c.type !== 'income' && c.type !== 'retail' && c.type !== 'discount' && c.type !== 'income_other');
        const badgeText = typeIcons[c.type] || (isExp ? '🔴 खर्च' : '🟢 कमाई');
        const badgeStyle = typeBadgeStyles[c.type] || (isExp ? 'background:#fee2e2; color:#b91c1c;' : 'background:#dcfce7; color:#15803d;');
        const amtColor = isExp ? '#dc2626' : '#16a34a';
        const sign = isExp ? '-' : '+';
        const timeFormatted = c.timestamp ? new Date(c.timestamp).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' }) + ', ' + new Date(c.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : (c.date || '');

        return `
              <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; padding:9px 12px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center; gap:8px; box-shadow:0 1px 3px rgba(0,0,0,0.04);">
                <div style="flex:1; min-width:0;">
                  <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                    <span style="${badgeStyle}; font-size:0.70rem; font-weight:800; padding:2px 6px; border-radius:4px;">${badgeText}</span>
                    <strong style="font-size:0.84rem; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(c.note)}</strong>
                  </div>
                  <div style="font-size:0.68rem; color:#94a3b8; font-weight:700; margin-top:2px;">
                    🕒 ${timeFormatted}
                  </div>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <span style="font-size:1.02rem; font-weight:900; color:${amtColor}; white-space:nowrap;">
                    ${sign}₹${Number(c.amount || 0).toLocaleString('hi-IN')}
                  </span>
                  <button type="button" onclick="window.AarogyamETailer.deleteCashflowItem('${c.id}')" title="हटाएं" style="background:#fef2f2; border:1px solid #fecaca; color:#dc2626; width:26px; height:26px; border-radius:50%; cursor:pointer; font-size:0.75rem; display:inline-flex; align-items:center; justify-content:center; padding:0;">
                    ✕
                  </button>
                </div>
              </div>
            `;
      }).join('')}
        </div>
      `;
    } catch (err) {
      console.error('Error rendering cashflow summary:', err);
    }
  }

  function toggleExpenseCategories() { }

  function toggleLegacyTools() {
    const wrap = document.getElementById('legacyToolsWrap');
    if (wrap) {
      const isHidden = wrap.style.display === 'none';
      wrap.style.display = isHidden ? 'block' : 'none';
      if (isHidden) {
        wrap.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }





  // Quick Khata Entry Handler in Tab 2
  function handleTab2KhataSubmit(e) {
    e.preventDefault();
    const name = (document.getElementById('tab2KhataName')?.value || '').trim();
    const mobile = (document.getElementById('tab2KhataMobile')?.value || '').trim().replace(/\D/g, '');
    const place = (document.getElementById('tab2KhataPlace')?.value || '').trim();
    const type = document.getElementById('tab2KhataType')?.value || 'give';
    const amt = Number(document.getElementById('tab2KhataAmount')?.value) || 0;
    const details = (document.getElementById('tab2KhataDetails')?.value || '').trim();
    const dueDate = document.getElementById('tab2KhataDueDate')?.value || '';

    if (!name || mobile.length < 10 || amt <= 0) {
      alert('कृपया नाम, 10 अंकों का मोबाइल नंबर और वैध राशि दर्ज करें!');
      return;
    }

    const entries = getLocalDiaryEntries();
    const newEntry = {
      id: 'kh_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      name: name,
      mobile: mobile,
      place: place || 'स्थानीय',
      type: 'customer',
      need: details || 'खाता हिसाब / उधारी',
      due_amount: type === 'give' ? amt : -amt,
      khata_type: type,
      bill_details: details,
      due_date: dueDate,
      created_at: new Date().toISOString(),
      followup_done: false,
      activity_log: []
    };

    entries.unshift(newEntry);
    saveLocalDiaryEntries(entries);
    syncDiaryToVaultAsync(entries);

    renderDiaryLedger();
    renderTodoPlanner();

    // Reset Form
    document.getElementById('tab2QuickKhataForm').reset();

    alert(`🎉 ${name} जी का खाता सफलतापूर्वक दर्ज हुआ! अब WhatsApp स्टेटमेंट भेजा जा रहा है...`);
    sendKhataStatementWhatsApp(newEntry.id);
  }

  // Authentic Khatabook Payment Reminder WhatsApp Sender
  function sendKhataStatementWhatsApp(id) {
    const entries = getLocalDiaryEntries();
    const e = entries.find(item => item.id === id);
    if (!e) return;

    const sMob = getUserMobile();
    const sName = getUserDisplayName();
    const shareId = getAppUserShareId();
    const token = generateKhataShareToken(e);
    const khataLink = `https://aarogyamindia.online/pages/smart-etailer.html?share_id=${encodeURIComponent(shareId)}&kdata=${token}`;

    const amt = Math.abs(Number(e.due_amount) || 0);
    const bill = e.bill_details || e.need || 'सामान व उत्पाद का हिसाब';
    const dueD = e.due_date ? `📅 *भुगतान वादा तारीख:* ${e.due_date}\n` : '';

    const msg = `🧾 *आरोग्यम मेरी डायरी — डिजिटल हिसाब व पेमेंट रिमाइंडर*\n\nनमस्ते *${e.name}* जी! 🙏\n\n*${sName}* (${sMob}) ने आपके खाते में *₹${amt}* का हिसाब दर्ज किया है।\n\n📝 *विवरण:* ${bill}\n${dueD}\n👉 *अपना पूरा खाता देखने, पुष्टि करने व रसीद पाने हेतु लिंक पर जाएं:*\n${khataLink}\n\n*(यदि लिंक नीली न दिखे, तो कृपया इस नंबर को अपने फ़ोन में सहेजें)*\n\n_Aarogyam India — सुरक्षित डिजिटल खाता व किसान समृद्धि मंच_`;

    // Increment WA counter
    incrementTodayActionCount('wa');

    window.open(`https://api.whatsapp.com/send?phone=91${e.mobile}&text=${encodeURIComponent(msg)}`, '_blank');
  }

  // =============================================================
  // MASTER SMART BUSINESS DIARY - EXTENSIONS & AUTOMATIONS V2
  // =============================================================

  // 1. DIARY & PHONEBOOK CONTACT PICKERS (SEARCHES LOCAL DIARY + PHONEBOOK)
  let currentPickerTarget = 'main'; // 'main' or 'khata'


  // VCF / vCard & CSV File Parser for 1-Click Phonebook Import
  function handleVcfFileImport(input) {
    if (!input.files || !input.files[0]) return;
    const file = input.files[0];
    const reader = new FileReader();

    reader.onload = function (e) {
      const content = e.target.result;
      const parsedContacts = [];

      if (file.name.toLowerCase().endsWith('.vcf') || content.includes('BEGIN:VCARD')) {
        // Parse vCard
        const vcards = content.split(/END:VCARD/i);
        vcards.forEach(card => {
          let name = '';
          let tel = '';
          const lines = card.split(/\r?\n/);
          for (const line of lines) {
            if (line.startsWith('FN:')) {
              name = line.replace('FN:', '').trim();
            } else if (!name && line.startsWith('N:')) {
              const parts = line.replace('N:', '').split(';');
              name = parts.filter(Boolean).reverse().join(' ').trim();
            } else if (line.includes('TEL') && line.includes(':')) {
              const rawTel = line.split(':')[1] || '';
              const cleanTel = rawTel.replace(/\D/g, '').slice(-10);
              if (cleanTel.length === 10) {
                tel = cleanTel;
              }
            }
          }
          if (name && tel) {
            parsedContacts.push({ name: name, mobile: tel, place: 'फोन संपर्क', source: 'phonebook' });
          }
        });
      } else {
        // Parse CSV (Name, Mobile, Place)
        const lines = content.split(/\r?\n/);
        lines.forEach((line, idx) => {
          if (idx === 0 && line.toLowerCase().includes('name')) return;
          const cols = line.split(',');
          if (cols.length >= 2) {
            const name = cols[0].replace(/["']/g, '').trim();
            const tel = cols[1].replace(/\D/g, '').slice(-10);
            const place = cols[2] ? cols[2].replace(/["']/g, '').trim() : 'फोन संपर्क';
            if (name && tel.length === 10) {
              parsedContacts.push({ name: name, mobile: tel, place: place, source: 'phonebook' });
            }
          }
        });
      }

      if (parsedContacts.length > 0) {
        let existing = [];
        try { existing = JSON.parse(localStorage.getItem('AI_PHONEBOOK_CACHE') || '[]'); } catch (_) { }
        const map = new Map();
        existing.forEach(c => map.set(c.mobile, c));
        parsedContacts.forEach(c => map.set(c.mobile, c));
        const updated = Array.from(map.values());
        localStorage.setItem('AI_PHONEBOOK_CACHE', JSON.stringify(updated));

        renderDiaryPickerList('');
        alert(`✓ बधाई! ${parsedContacts.length} संपर्क आपकी फ़ोन बुक से सफलतापूर्वक लोड हो गए!`);
      } else {
        alert('फ़ाइल में कोई मान्य 10 अंकों का संपर्क नहीं मिला। कृपया सही .vcf फ़ाइल चुनें।');
      }
    };

    reader.readAsText(file);
  }


  let activePickerCategoryFilter = 'team';

  function openDiaryContactPicker(targetMode = 'main', initialCategory = 'team') {
    currentPickerTarget = targetMode;
    activePickerCategoryFilter = initialCategory || 'team';
    const modal = document.getElementById('diaryContactPickerModal');
    if (!modal) return;
    modal.style.removeProperty('display');
    modal.style.setProperty('display', 'flex', 'important');

    const myMob = getUserMobile();
    const myShareId = getAppUserShareId();
    const myProfileId = getAppUserProfileId();

    updatePickerTabStyles();
    renderDiaryPickerList('');
    modal.style.display = 'flex';
    try {
      if (!window.history.state || window.history.state.modal !== 'diaryContactPickerModal') {
        window.history.pushState({ modal: 'diaryContactPickerModal' }, '');
      }
    } catch (_) { }

    if (!myMob) {
      renderDiaryPickerList('');
      return;
    }

    // 1. Fetch live Khatabook entries from Supabase so Khatabook contacts show up immediately!
    if (typeof loadKbEntriesFromSupabase === 'function') {
      loadKbEntriesFromSupabase().then(() => {
        const searchVal = document.getElementById('diaryPickerSearchInput')?.value || '';
        renderDiaryPickerList(searchVal);
      }).catch(() => { });
    }

    // 2. Fetch User's Direct Referrals from Supabase (5-min session cache so opening picker is zero-egress)
    try {
      const pickerSyncKey = 'AI_TEAM_PROFILES_SYNC_TS_' + (myMob || myShareId || 'anon');
      const lastPickerSync = Number(sessionStorage.getItem(pickerSyncKey) || 0);
      if (lastPickerSync && (Date.now() - lastPickerSync < 300000) && localStorage.getItem('AI_DIRECT_REFERRALS_CACHE') !== null) {
        return;
      }
      const isUuid = (str) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(str || ''));
      const orFilters = [];
      if (/^[0-9]{10}$/.test(myMob)) orFilters.push(`referral_mobile.eq.${myMob}`);
      if (myShareId) {
        orFilters.push(`referral_code.eq.${myShareId}`);
      }
      if (myProfileId && isUuid(myProfileId)) orFilters.push(`referred_by.eq.${myProfileId}`);

      if (orFilters.length > 0) {
        const filterStr = orFilters.join(',');
        const onProfilesLoaded = (data) => {
          try { sessionStorage.setItem('AI_TEAM_PROFILES_SYNC_TS_' + (myMob || myShareId || 'anon'), String(Date.now())); } catch (_) { }
          if (data && data.length > 0) {
            localStorage.setItem('AI_DIRECT_REFERRALS_CACHE', JSON.stringify(data));
            const searchVal = document.getElementById('diaryPickerSearchInput')?.value || '';
            renderDiaryPickerList(searchVal);
          }
        };

        if (window.supabase && typeof window.supabase.createClient === 'function') {
          const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
          client.from('profiles').select('id, full_name, mobile, district, address, share_id, referral_mobile, referral_code, referred_by, is_active, role, membership_level, created_at').or(filterStr).order('created_at', { ascending: false }).limit(1000).then(({ data: refData, error }) => {
            if (!error && refData && refData.length > 0) {
              onProfilesLoaded(refData);
            } else if (typeof fetch === 'function') {
              const qUrl = `https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/profiles?or=(${encodeURIComponent(filterStr)})&select=id,full_name,mobile,district,address,share_id,referral_mobile,referral_code,referred_by,is_active,role,membership_level,created_at&order=created_at.desc&limit=1000`;
              fetch(qUrl, { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY } })
                .then(r => r.json())
                .then(d => { if (Array.isArray(d) && d.length > 0) onProfilesLoaded(d); })
                .catch(() => { });
            }
          }).catch(() => { });
        } else if (typeof fetch === 'function') {
          const qUrl = `https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/profiles?or=(${encodeURIComponent(filterStr)})&select=id,full_name,mobile,district,address,share_id,referral_mobile,referral_code,referred_by,is_active,role,membership_level,created_at&order=created_at.desc&limit=1000`;
          fetch(qUrl, { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY } })
            .then(r => r.json())
            .then(d => { if (Array.isArray(d) && d.length > 0) onProfilesLoaded(d); })
            .catch(() => { });
        }
      }
    } catch (_) { }
  }

  function closeDiaryContactPicker() {
    const modal = document.getElementById('diaryContactPickerModal');
    if (modal) modal.style.display = 'none';
    try {
      if (window.history.state && window.history.state.modal === 'diaryContactPickerModal') {
        window.history.back();
      }
    } catch (_) { }
  }

  function switchPickerCategory(cat) {
    activePickerCategoryFilter = cat;
    updatePickerTabStyles();
    const searchVal = document.getElementById('diaryPickerSearchInput')?.value || '';
    renderDiaryPickerList(searchVal);
  }

  function markContactSelected(mobile) {
    const clean = sanitize10DigitMobile(mobile || '');
    if (!clean) return;
    try {
      let sel = JSON.parse(localStorage.getItem('AI_PICKER_SELECTED_MOBILES') || '[]');
      if (!Array.isArray(sel)) sel = [];
      if (!sel.includes(clean)) {
        sel.push(clean);
        localStorage.setItem('AI_PICKER_SELECTED_MOBILES', JSON.stringify(sel));
      }
    } catch (_) { }
  }

  function updatePickerTabStyles() {
    const teamBtn = document.getElementById('tabPickTeam') || document.getElementById('tabPickDiary');
    const pbBtn = document.getElementById('tabPickPhonebook');
    const khataBtn = document.getElementById('tabPickKhata');

    const setActiveStyle = (btn, isActive) => {
      if (!btn) return;
      if (isActive) {
        btn.style.background = '#000000';
        btn.style.color = '#ffffff';
        btn.style.borderColor = '#000000';
      } else {
        btn.style.background = '#f1f5f9';
        btn.style.color = '#000000';
        btn.style.borderColor = '#94a3b8';
      }
    };

    setActiveStyle(teamBtn, activePickerCategoryFilter === 'team');
    setActiveStyle(pbBtn, activePickerCategoryFilter === 'phonebook');
    setActiveStyle(khataBtn, activePickerCategoryFilter === 'khata');
  }

  function filterDiaryPickerContacts(q) {
    renderDiaryPickerList(q || '');
  }

  // Native Device Contacts Access (0 Supabase Egress - Stored 100% locally)
  async function pickDeviceContacts(targetMode) {
    if (targetMode) currentPickerTarget = targetMode;
    if ('contacts' in navigator && 'ContactsManager' in window) {
      try {
        const props = ['name', 'tel'];
        const contacts = await navigator.contacts.select(props, { multiple: true });
        if (contacts && contacts.length > 0) {
          let pb = [];
          try { pb = JSON.parse(localStorage.getItem('AI_PHONEBOOK_CACHE') || '[]'); } catch (_) { }
          const pbMap = new Map();
          pb.forEach(c => pbMap.set(c.mobile, c));

          let lastMobile = null;
          contacts.forEach(c => {
            const name = (c.name && c.name[0]) || 'फोन संपर्क';
            let tel = (c.tel && c.tel[0]) || '';
            tel = sanitize10DigitMobile(tel);
            if (tel.length === 10) {
              const entry = { name: name, mobile: tel, place: 'डिवाइस संपर्क', source: 'phonebook' };
              pbMap.set(tel, entry);
              lastMobile = tel;
            }
          });

          localStorage.setItem('AI_PHONEBOOK_CACHE', JSON.stringify(Array.from(pbMap.values())));
          activePickerCategoryFilter = 'phonebook';
          updatePickerTabStyles();
          renderDiaryPickerList('');

          if (contacts.length === 1 && lastMobile) {
            selectContactFromDiary(lastMobile);
          } else {
            alert(`✓ ${contacts.length} संपर्क आपके फ़ोन से सफलतापूर्वक फ़ोन बुक में लोड हो गए!`);
          }
          return;
        }
      } catch (err) {
        console.warn('Native contacts select cancelled or failed:', err);
      }
    } else {
      alert('ℹ️ आपके ब्राउज़र में सीधा संपर्क चयन उपलब्ध नहीं है। कृपया "CSV / VCF अपलोड" बटन का उपयोग करके संपर्क फ़ाइल चुनें।');
    }
  }

  function triggerVcfImport() {
    const fileInp = document.getElementById('diaryVcfFileInput');
    if (fileInp) fileInp.click();
  }

  // ADVANCED FEATURE 1: Direct 1-Tap Fill into Team Entry Form

  // 1-Tap Direct Add Contact from Phonebook / Staging to Diary (Zero-Duplicates, Preserves Cloud Survey Backup)
  function addContactDirectToDiary(mobile, sourceCat, isMemberActive) {
    const cleanMob = sanitize10DigitMobile(mobile || '');
    if (!cleanMob || cleanMob.length !== 10) {
      alert('कृपया मान्य 10 अंकों का मोबाइल नंबर चुनें!');
      return;
    }
    const diaryEntries = getLocalDiaryEntries();
    const existing = diaryEntries.find(d => sanitize10DigitMobile(d.mobile || '') === cleanMob);
    if (existing) {
      if (typeof showToast === 'function') {
        showToast('ℹ️ ' + (existing.name || cleanMob) + ' पहले से आपकी डायरी व सर्वे लिस्ट में सुरक्षित हैं!', 'info');
      } else {
        alert('ℹ️ ' + (existing.name || cleanMob) + ' पहले से आपकी डायरी व सर्वे लिस्ट में सुरक्षित हैं!');
      }
      return;
    }

    const contact = findContactAnywhere(cleanMob) || { name: 'फ़ोन संपर्क', mobile: cleanMob, place: 'स्थानीय' };
    const myMob = getUserMobile();
    const myShareId = getAppUserShareId();
    const myProfileId = getAppUserProfileId();

    const isUuid = (str) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(str || ''));
    let validProfileId = (myProfileId && isUuid(myProfileId)) ? myProfileId : null;
    if (!validProfileId && myMob === '7974422572') {
      validProfileId = '52ef705c-bb45-4137-bee4-a3f8df73b676';
    } else if (!validProfileId && myMob === '7049294111') {
      validProfileId = '8be4dbb6-2078-4ddd-955c-bc2e557557c7';
    }
    if (myMob !== '7974422572' && validProfileId === '52ef705c-bb45-4137-bee4-a3f8df73b676') {
      validProfileId = null;
    }

    // Auto-Categorization as requested by user:
    let finalType = 'customer';
    let finalCustomFilter = '';
    let surveyOccupation = 'किसान / ग्राहक';
    let finalTeamStatus = null;
    let finalIsActive = false;

    if (sourceCat === 'phonebook' || contact.source === 'phonebook' || contact.is_phonebook) {
      finalType = 'customer';
      finalCustomFilter = 'phonebook';
      surveyOccupation = 'फ़ोन बुक संपर्क';
    } else if (sourceCat === 'team' || contact.source === 'referral' || contact.is_team) {
      finalType = 'team';
      finalIsActive = Boolean(isMemberActive ?? contact.is_active);
      finalCustomFilter = finalIsActive ? 'aarogyam_active' : 'aarogyam_inactive';
      surveyOccupation = finalIsActive ? 'आरोग्यम एक्टिव साथी' : 'आरोग्यम इनएक्टिव साथी';
      finalTeamStatus = finalIsActive ? 'active' : 'joined';
    } else if (contact.netsurf_id || contact.company_id) {
      finalType = 'team';
      finalCustomFilter = 'company';
      surveyOccupation = 'आपकी कंपनी साथी';
      finalTeamStatus = 'joined';
    }

    const teamAiId = (finalType === 'team') ? ('AI' + cleanMob.slice(-6)) : '';

    const newEntry = {
      id: 'entry_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      name: contact.name || 'फ़ोन संपर्क',
      mobile: cleanMob,
      place: contact.place || 'स्थानीय',
      type: finalType,
      team_status: finalTeamStatus,
      is_active: finalIsActive,
      aarogyam_id: teamAiId,
      aiid: teamAiId,
      custom_filter: finalCustomFilter,
      netsurf_id: contact.netsurf_id || '',
      company_id: contact.netsurf_id || contact.company_id || '',
      need: contact.need || 'crop_doctor',
      sub_item_id: 'ns_agri_stimrich',
      sub_item_title: '🌱 स्टीमरिच (Biofit Stimrich)',
      is_autoship: finalType === 'autoship',
      distributor_mobile: myMob,
      referred_by: myShareId,
      created_at: new Date().toISOString(),
      followup_done: false,
      activity_log: []
    };

    diaryEntries.unshift(newEntry);
    saveLocalDiaryEntries(diaryEntries);
    syncDiaryToVaultAsync(diaryEntries);

    // Push Worldwide to Supabase surveys (Zero duplicates, Guaranteed REST + SDK Fallback)
    const surveyPayload = {
      profile_id: validProfileId,
      name: newEntry.name,
      mobile: cleanMob,
      occupation: surveyOccupation,
      state: newEntry.place || 'मध्य प्रदेश',
      district: newEntry.place || 'स्थानीय',
      village: newEntry.place || 'स्थानीय',
      selected_categories: [newEntry.need || 'crop_doctor', finalType],
      category_answers: {
        source: 'smart_diary',
        created_by_mobile: myMob,
        distributor_mobile: myMob,
        referred_by: myShareId,
        entity_type: finalType,
        team_status: finalTeamStatus,
        need: newEntry.need,
        custom_filter: finalCustomFilter,
        netsurf_id: newEntry.netsurf_id || '',
        timestamp: new Date().toISOString()
      }
    };

    // Method 1: SDK upsert
    try {
      if (window.supabase && typeof window.supabase.createClient === 'function') {
        const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
        client.from('surveys').upsert([surveyPayload], { onConflict: 'mobile' }).catch(() => { });
      }
    } catch (_) { }

    // Method 2: Direct REST fetch (Check & Patch if existing, or POST if new)
    try {
      const checkUrl = `https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/surveys?mobile=eq.${cleanMob}&category_answers->>created_by_mobile=eq.${myMob}&select=id&limit=1`;
      fetch(checkUrl, {
        headers: {
          'apikey': SUPABASE_KEY,
          'Authorization': 'Bearer ' + SUPABASE_KEY
        }
      }).then(r => r.json()).then(matches => {
        if (Array.isArray(matches) && matches.length > 0 && matches[0].id) {
          fetch(`https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/surveys?id=eq.${matches[0].id}`, {
            method: 'PATCH',
            headers: {
              'apikey': SUPABASE_KEY,
              'Authorization': 'Bearer ' + SUPABASE_KEY,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(surveyPayload)
          }).catch(() => { });
        } else {
          fetch('https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/surveys', {
            method: 'POST',
            headers: {
              'apikey': SUPABASE_KEY,
              'Authorization': 'Bearer ' + SUPABASE_KEY,
              'Content-Type': 'application/json',
              'Prefer': 'return=minimal'
            },
            body: JSON.stringify(surveyPayload)
          }).catch(() => { });
        }
      }).catch(() => {
        fetch('https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/surveys', {
          method: 'POST',
          headers: {
            'apikey': SUPABASE_KEY,
            'Authorization': 'Bearer ' + SUPABASE_KEY,
            'Content-Type': 'application/json',
            'Prefer': 'return=minimal'
          },
          body: JSON.stringify(surveyPayload)
        }).catch(() => { });
      });
    } catch (_) { }

    markContactSelected(cleanMob);
    updateDiaryHeroLevel();
    const searchVal = document.getElementById('diaryPickerSearchInput')?.value || '';
    renderDiaryPickerList(searchVal);
    if (typeof renderEntryPageContactList === 'function') renderEntryPageContactList(1);
    if (typeof renderDiaryFollowups === 'function') renderDiaryFollowups();
    if (typeof renderTodoPlanner === 'function') renderTodoPlanner();
    if (typeof updateHubQueueProgressUI === 'function') updateHubQueueProgressUI();
    if (typeof showToast === 'function') {
      showToast('🎉 ' + newEntry.name + ' सफलतापूर्वक डायरी व सर्वे लिस्ट में सुरक्षित हो गए!', 'success');
    } else {
      alert('🎉 ' + newEntry.name + ' सफलतापूर्वक डायरी व सर्वे लिस्ट में सुरक्षित हो गए!');
    }
  }

  function directFillToEntryForm(mobile) {
    const contact = findContactAnywhere(mobile);
    if (!contact) return;
    markContactSelected(mobile);

    if (document.getElementById('diaryInputMobile')) {
      if (document.getElementById('diaryInputName')) document.getElementById('diaryInputName').value = contact.name || '';
      if (document.getElementById('diaryInputMobile')) document.getElementById('diaryInputMobile').value = contact.mobile || '';
      if (document.getElementById('diaryInputPlace')) document.getElementById('diaryInputPlace').value = contact.place || '';
      if (contact.type && typeof setEntityType === 'function') setEntityType(contact.type);
      if (contact.crop_name && document.getElementById('diaryCropName')) document.getElementById('diaryCropName').value = contact.crop_name;
      if (contact.netsurf_id && document.getElementById('diaryInputNetsurfId')) document.getElementById('diaryInputNetsurfId').value = contact.netsurf_id;

      closeDiaryContactPicker();

      const diaryForm = document.getElementById('smartDiaryForm');
      if (diaryForm) {
        diaryForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
        diaryForm.style.transition = 'box-shadow 0.3s ease';
        diaryForm.style.boxShadow = '0 0 20px rgba(37,99,235,0.6)';
        setTimeout(() => { diaryForm.style.boxShadow = 'none'; }, 1500);
      }
    } else {
      const targetUrl = `/pages/myteam.html?autofillMobile=${encodeURIComponent(contact.mobile)}&autofillName=${encodeURIComponent(contact.name || '')}&autofillPlace=${encodeURIComponent(contact.place || '')}`;
      window.location.href = targetUrl;
    }
  }

  // ADVANCED FEATURE 2: Direct 1-Tap Fill into Khatabook Party Modal
  function directFillToKhataForm(mobile) {
    const contact = findContactAnywhere(mobile);
    if (!contact) return;
    markContactSelected(mobile);

    if (document.getElementById('kbAddPartyModal')) {
      closeDiaryContactPicker();
      openAddPartyModal();
      if (document.getElementById('kbPartyMobile')) document.getElementById('kbPartyMobile').value = contact.mobile || '';
      if (document.getElementById('kbPartyName')) document.getElementById('kbPartyName').value = contact.name || '';
      if (document.getElementById('kbPartyPlace')) document.getElementById('kbPartyPlace').value = contact.place || '';
      handleKbMobileAutoLookup(contact.mobile);
    } else {
      const targetUrl = `/pages/myteam-bahikhata.html?openAddParty=1&autofillMobile=${encodeURIComponent(contact.mobile)}&autofillName=${encodeURIComponent(contact.name || '')}&autofillPlace=${encodeURIComponent(contact.place || '')}`;
      window.location.href = targetUrl;
    }
  }

  function findContactAnywhere(mobile) {
    const cleanMob = sanitize10DigitMobile(mobile || '');
    if (!cleanMob) return null;

    const diaryEntries = getLocalDiaryEntries();
    let contact = diaryEntries.find(e => sanitize10DigitMobile(e.mobile) === cleanMob);
    if (!contact) {
      const kbEntries = getKbEntries();
      const k = kbEntries.find(e => sanitize10DigitMobile(e.customer_mobile) === cleanMob);
      if (k) contact = { name: k.customer_name, mobile: sanitize10DigitMobile(k.customer_mobile), place: k.customer_place, type: k.party_type || 'customer' };
    }
    if (!contact) {
      let directRefEntries = [];
      try { directRefEntries = JSON.parse(localStorage.getItem('AI_DIRECT_REFERRALS_CACHE') || '[]'); } catch (_) { }
      const r = directRefEntries.find(e => sanitize10DigitMobile(e.mobile || e.phone) === cleanMob);
      if (r) contact = { name: r.full_name || r.name, mobile: sanitize10DigitMobile(r.mobile || r.phone), place: r.district || r.place || r.city || r.address, type: 'team', aarogyam_id: r.share_id || '', netsurf_id: r.netsurf_id || '' };
    }
    if (!contact) {
      let pbEntries = [];
      try { pbEntries = JSON.parse(localStorage.getItem('AI_PHONEBOOK_CACHE') || '[]'); } catch (_) { }
      const p = pbEntries.find(e => sanitize10DigitMobile(e.mobile) === cleanMob);
      if (p) contact = p;
    }
    return contact;
  }

  function isUserAccountActive() {
    let u = {};
    try { u = JSON.parse(localStorage.getItem('AI_USER') || localStorage.getItem('AI_PROFILE') || '{}'); } catch (_) { }
    const mob = String(u.mobile || u.phone || getUserMobile() || localStorage.getItem('aim_user_mobile') || '').replace(/\D/g, '').slice(-10);
    if (mob === '7974422572' || mob === '7049294111' || mob === '6260004158' || u.role === 'admin') return true;
    let isActive = Boolean(u.is_active || u.is_subscriber || u.status === 'active' || u.status === 'ACTIVE' || u.isVip);
    if (!isActive) {
      if (localStorage.getItem('user_is_active') === 'true' || localStorage.getItem('user_is_subscriber') === 'true') {
        isActive = true;
      } else {
        try {
          const p = JSON.parse(localStorage.getItem('AI_PURCHASES') || localStorage.getItem('purchases') || '[]');
          const b = JSON.parse(localStorage.getItem('my_purchased_book_ids') || '[]');
          if ((Array.isArray(p) && p.length > 0) || (Array.isArray(b) && b.length > 0)) isActive = true;
        } catch (_) { }
      }
    }
    return isActive;
  }

  function renderDiaryPickerList(query) {
    const listWrap = document.getElementById('diaryPickerContactsList') || document.getElementById('diaryContactPickerList');
    if (!listWrap) return;

    const diaryEntries = getLocalDiaryEntries();
    const kbEntries = getKbEntries();
    let pbEntries = [];
    let directRefEntries = [];
    try { pbEntries = JSON.parse(localStorage.getItem('AI_PHONEBOOK_CACHE') || '[]'); } catch (_) { }
    try {
      directRefEntries = JSON.parse(localStorage.getItem('AI_DIRECT_REFERRALS_CACHE') || '[]');
      if (!directRefEntries.length) {
        directRefEntries = JSON.parse(localStorage.getItem('AOI_DIRECT_REFERRALS_LEDGER') || '[]');
      }
    } catch (_) { }

    const diaryMobilesSet = new Set(diaryEntries.map(e => sanitize10DigitMobile(e.mobile || '')).filter(Boolean));
    let manualSelectedMobiles = [];
    try { manualSelectedMobiles = JSON.parse(localStorage.getItem('AI_PICKER_SELECTED_MOBILES') || '[]'); } catch (_) { }
    const selectedMobilesSet = new Set([...diaryMobilesSet, ...manualSelectedMobiles]);

    const allContactsMap = new Map();

    const getOrCreateContact = (mob, defaultProps) => {
      if (!allContactsMap.has(mob)) {
        allContactsMap.set(mob, {
          id: defaultProps.id || ('cnt_' + mob),
          name: defaultProps.name || '',
          mobile: mob,
          place: defaultProps.place || '',
          type: defaultProps.type || 'customer',
          crop_name: defaultProps.crop_name || '',
          netsurf_id: defaultProps.netsurf_id || '',
          source: defaultProps.source || 'diary',
          is_team: Boolean(defaultProps.is_team),
          is_khata: Boolean(defaultProps.is_khata),
          is_diary: Boolean(defaultProps.is_diary),
          is_phonebook: Boolean(defaultProps.is_phonebook),
          is_registered: Boolean(defaultProps.is_registered),
          is_selected: selectedMobilesSet.has(mob)
        });
      }
      return allContactsMap.get(mob);
    };

    // 1. User's Direct Referrals / Team Members (Priority 1)
    directRefEntries.forEach(r => {
      const rMob = sanitize10DigitMobile(r.mobile || r.phone || '');
      if (rMob) {
        const isMemberActive = Boolean(r.is_active === true || r.is_active === 'true' || r.role === 'admin' || r.membership_level === 'vip');
        const item = getOrCreateContact(rMob, {
          id: 'ref_' + rMob,
          name: r.full_name || r.name || 'डायरेक्ट टीम साथी',
          place: r.district || r.place || r.city || r.address || '',
          source: 'referral',
          type: 'team',
          aarogyam_id: r.share_id || '',
          netsurf_id: r.netsurf_id || '',
          is_team: true,
          is_registered: true,
          is_active: isMemberActive
        });
        item.is_team = true;
        item.is_registered = true;
        item.is_active = isMemberActive;
        if (r.share_id) item.aarogyam_id = r.share_id;
        if (r.netsurf_id) item.netsurf_id = r.netsurf_id;
        if (!item.name || item.name === 'किसान साथी' || item.name === 'खाता ग्राहक' || item.name === 'संपर्क') {
          if (r.full_name || r.name) item.name = r.full_name || r.name;
        }
        if (!item.place && (r.district || r.place || r.city || r.address)) {
          item.place = r.district || r.place || r.city || r.address;
        }
      }
    });

    // 2. Local Diary Entries
    diaryEntries.forEach(e => {
      const eMob = sanitize10DigitMobile(e.mobile || '');
      if (eMob) {
        const item = getOrCreateContact(eMob, {
          id: e.id,
          name: e.name || 'किसान साथी',
          place: e.place || '',
          source: 'diary',
          type: e.type || 'customer',
          crop_name: e.crop_name || '',
          netsurf_id: e.netsurf_id || '',
          is_diary: true,
          is_team: false
        });
        item.is_diary = true;
        if (e.name && (!item.name || item.name === 'खाता ग्राहक' || item.name === 'संपर्क')) item.name = e.name;
        if (e.place && !item.place) item.place = e.place;
        if (e.crop_name) item.crop_name = e.crop_name;
        if (e.netsurf_id && !item.netsurf_id) item.netsurf_id = e.netsurf_id;
      }
    });

    // 3. Khatabook Parties
    kbEntries.forEach(k => {
      const kMob = sanitize10DigitMobile(k.customer_mobile || '');
      if (kMob) {
        const item = getOrCreateContact(kMob, {
          id: 'kb_' + (k.id || kMob),
          name: k.customer_name || 'खाता ग्राहक',
          place: k.customer_place || '',
          source: 'khata',
          type: k.party_type || 'customer',
          is_khata: true
        });
        item.is_khata = true;
        if (k.customer_name && (!item.name || item.name === 'संपर्क')) item.name = k.customer_name;
        if (k.customer_place && !item.place) item.place = k.customer_place;
      }
    });

    // 4. Phonebook Cache
    pbEntries.forEach(p => {
      const pMob = sanitize10DigitMobile(p.mobile || '');
      if (pMob) {
        const item = getOrCreateContact(pMob, {
          id: 'pb_' + pMob,
          name: p.name || 'संपर्क',
          place: p.place || '',
          source: 'phonebook',
          type: 'customer',
          is_phonebook: true
        });
        item.is_phonebook = true;
        if (p.name && !item.name) item.name = p.name;
        if (p.place && !item.place) item.place = p.place;
      }
    });

    // 5. Cloud Surveys Cache (from Supabase - for Picker only, never pollutes Diary)
    let cloudSurveyEntries = [];
    try { cloudSurveyEntries = JSON.parse(localStorage.getItem('AI_CLOUD_SURVEYS_CACHE') || '[]'); } catch (_) { }
    cloudSurveyEntries.forEach(s => {
      const sMob = sanitize10DigitMobile(s.mobile || '');
      if (sMob) {
        const item = getOrCreateContact(sMob, {
          id: s.id || ('surv_' + sMob),
          name: s.name || 'किसान साथी',
          place: s.place || '',
          source: 'cloud_survey',
          type: s.type || 'customer',
          crop_name: s.crop_name || '',
          netsurf_id: s.netsurf_id || '',
          is_phonebook: true
        });
        if (s.name && (!item.name || item.name === 'किसान साथी' || item.name === 'संपर्क')) item.name = s.name;
        if (s.place && !item.place) item.place = s.place;
        if (s.netsurf_id && !item.netsurf_id) item.netsurf_id = s.netsurf_id;
      }
    });

    const allContacts = Array.from(allContactsMap.values());
    const q = (query || '').toLowerCase().trim();

    const filtered = allContacts.filter(e => {
      if (activePickerCategoryFilter === 'active' && e.is_selected) return false;
      if (activePickerCategoryFilter === 'inactive' && !e.is_selected) return false;
      // STRICT: My Team tab strictly contains verified direct team referrals from Supabase
      if (activePickerCategoryFilter === 'team' && e.source !== 'referral') return false;
      if (activePickerCategoryFilter === 'diary' && !e.is_diary && e.source !== 'diary') return false;
      if (activePickerCategoryFilter === 'phonebook' && !e.is_phonebook && e.source !== 'phonebook') return false;
      if (activePickerCategoryFilter === 'khata' && !e.is_khata && e.source !== 'khata') return false;

      if (!q) return true;
      return (e.name && e.name.toLowerCase().includes(q)) ||
        (e.mobile && e.mobile.includes(q)) ||
        (e.place && e.place.toLowerCase().includes(q)) ||
        (e.netsurf_id && e.netsurf_id.toLowerCase().includes(q));
    });

    if (filtered.length === 0) {
      let emptyMsg = 'ऊपर "फ़ोन से चुनें" या "CSV / VCF अपलोड" बटन दबाकर संपर्क लोड करें या फ़ॉर्म में सीधे नया नंबर दर्ज करें।';
      let icon = '📭';
      if (activePickerCategoryFilter === 'active') {
        icon = '🎉';
        emptyMsg = 'बधाई! सभी उपलब्ध संपर्क सेलेक्ट किए जा चुके हैं। कोई शेष नया संपर्क नहीं बचा।';
      } else if (activePickerCategoryFilter === 'inactive') {
        icon = '⚪';
        emptyMsg = 'अभी कोई संपर्क सेलेक्ट या इनएक्टिव नहीं है। जो संपर्क आप फॉर्म में चुनेंगे वे यहाँ दिखेंगे।';
      } else if (activePickerCategoryFilter === 'team') {
        icon = '🤝';
        emptyMsg = 'कोई डायरेक्ट टीम साथी नहीं मिला। आपकी शेयर आईडी से जुड़ने वाले साथी यहाँ स्वतः दिखाई देंगे।';
      } else if (activePickerCategoryFilter === 'diary') {
        icon = '📖';
        emptyMsg = 'डायरी में अभी कोई संपर्क नहीं है। नीचे फॉर्म से संपर्क सहेजें।';
      } else if (activePickerCategoryFilter === 'khata') {
        icon = '📕';
        emptyMsg = 'कोई बहीखाता ग्राहक नहीं मिला। बहीखाता में नए लेन-देन दर्ज करते ही वे यहाँ दिखेंगे।';
      }

      listWrap.innerHTML = `
        <div style="text-align:center; padding:24px; color:#000000; font-size:0.88rem; font-weight:800; background:#ffffff; border-radius:10px; border:2px dashed #000000;">
          <div style="font-size:2rem; margin-bottom:6px;">${icon}</div>
          <strong style="color:#000000 !important; display:block; font-size:1.0rem; font-weight:900;">कोई संपर्क नहीं मिला</strong>
          <span style="font-size:0.80rem; color:#000000 !important; font-weight:700; display:block; margin-top:4px;">
            ${emptyMsg}
          </span>
        </div>
      `;
      return;
    }

    const itemsHtml = filtered.map(e => {
      let badgeLabel = '📖 डायरी';
      let badgeBorder = '1.5px solid #000000';
      if (e.is_team || e.source === 'referral') {
        badgeLabel = '🤝 My Team';
      } else if (e.is_khata || e.source === 'khata') {
        badgeLabel = '📕 बहीखाता';
      } else if (e.is_phonebook || e.source === 'phonebook') {
        badgeLabel = '📱 फ़ोन बुक';
      }

      const isTeamCard = Boolean(e.is_team || e.source === 'referral');
      const isAppUserActive = isUserAccountActive();
      // User rule: If the logged-in user who made entry is active, they can view ALL team members clearly (active & inactive).
      // If the logged-in user is inactive, team details are locked/blurred.
      const isCardLocked = isTeamCard && !isAppUserActive;

      if (isCardLocked) {
        return `
          <div style="background:#ffffff; border:1.5px solid #fca5a5; border-radius:10px; padding:12px; margin-bottom:8px; box-shadow:0 2px 6px rgba(239,68,68,0.08); display:flex; flex-direction:column; gap:8px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
              <div style="flex:1; min-width:0;">
                <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                  <strong style="filter:blur(4.5px); -webkit-filter:blur(4.5px); user-select:none; pointer-events:none; color:#000000 !important; font-size:1.02rem; font-weight:900; line-height:1.2;">${e.name}</strong>
                  <span style="background:#fef2f2 !important; color:#dc2626 !important; font-size:0.72rem !important; font-weight:900 !important; padding:2px 8px; border-radius:6px; border:1px solid #ef4444 !important; display:inline-flex; align-items:center; gap:4px;">🔒 इनएक्टिव साथी (विवरण लॉक)</span>
                </div>
                <span style="filter:blur(4.5px); -webkit-filter:blur(4.5px); user-select:none; pointer-events:none; font-size:0.86rem; color:#475569 !important; font-weight:800; display:block; margin-top:3px; word-break:break-all;">
                  📞 +91 ${e.mobile ? (e.mobile.slice(0, 2) + '******' + e.mobile.slice(-2)) : '**********'} ${e.place ? '• 📍 ' + e.place : ''}
                </span>
              </div>
              <span style="background:#ffffff; color:#dc2626 !important; font-size:0.74rem; font-weight:900; padding:3px 8px; border-radius:6px; border:1.5px solid #ef4444; white-space:nowrap; flex-shrink:0;">
                🔒 My Team
              </span>
            </div>

            <div style="background:#fff7ed; border:1px dashed #f97316; border-radius:6px; padding:7px 10px; font-size:0.75rem; color:#9a3412; font-weight:800; display:flex; align-items:center; gap:6px;">
              <span>⚡</span> <span>यह डायरेक्ट टीम साथी अभी इनएक्टिव हैं। साथी द्वारा ई-बुक सक्रियण के बाद इनका विवरण अनलॉक हो जाएगा।</span>
            </div>
          </div>
        `;
      }

      return `
        <div style="background:#ffffff; border:2px solid #000000; border-radius:10px; padding:12px; margin-bottom:8px; box-shadow:0 2px 6px rgba(0,0,0,0.06); display:flex; flex-direction:column; gap:8px;">
          <div onclick="window.AarogyamETailer.selectContactFromDiary('${e.mobile}')" style="cursor:pointer; display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
            <div style="flex:1; min-width:0;">
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                <strong style="color:#000000 !important; font-size:1.02rem; font-weight:900; line-height:1.2;">${e.name}</strong>
                ${(e.is_team || e.source === 'referral') ? (e.is_active ? '<span style="background:#f0fdf4 !important; color:#16a34a !important; font-size:0.74rem !important; font-weight:900 !important; padding:3px 8px; border-radius:6px; border:1.5px solid #16a34a !important;">🟢 एक्टिव साथी</span>' : '<span style="background:#f8fafc !important; color:#475569 !important; font-size:0.74rem !important; font-weight:900 !important; padding:3px 8px; border-radius:6px; border:1.5px solid #94a3b8 !important;">⚪ इनएक्टिव साथी</span>') : ''}
                ${e.is_selected ? '<span style="background:#f1f5f9; color:#000000; font-size:0.70rem; font-weight:900; padding:2px 6px; border-radius:4px; border:1.5px solid #000000;">✔️ सहेजा गया / सेलेक्टेड</span>' : ''}
              </div>
              <span style="font-size:0.86rem; color:#000000 !important; font-weight:800; display:block; margin-top:3px; word-break:break-all;">
                📞 +91 ${e.mobile} ${e.place ? '• 📍 ' + e.place : ''} ${e.aarogyam_id ? '• 🆔 आरोग्यम: ' + e.aarogyam_id : ''} ${e.netsurf_id && e.netsurf_id !== e.aarogyam_id ? '• 💼 नेटसर्फ: ' + e.netsurf_id : ''}
              </span>
            </div>
            <span style="background:#ffffff; color:#000000 !important; font-size:0.74rem; font-weight:900; padding:3px 8px; border-radius:6px; border:${badgeBorder}; white-space:nowrap; flex-shrink:0;">
              ${badgeLabel}
            </span>
          </div>

          <div style="display:flex; gap:6px; border-top:1.5px solid #cbd5e1; padding-top:8px; margin-top:2px; flex-wrap:wrap;">
            ${diaryMobilesSet.has(e.mobile) ? `
              <span style="flex:1; background:#f0fdf4 !important; color:#16a34a !important; border:1.5px solid #16a34a; border-radius:6px; padding:8px 8px; font-size:0.78rem; font-weight:900; text-align:center; display:flex; align-items:center; justify-content:center; gap:4px; white-space:nowrap;">
                <span>✓</span> <span>डायरी में सुरक्षित</span>
              </span>
            ` : `
              <button type="button" onclick="event.stopPropagation(); window.AarogyamETailer.addContactDirectToDiary('${e.mobile}', '${e.source || activePickerCategoryFilter}', ${Boolean(e.is_active)})" style="flex:1; background:#16a34a !important; color:#ffffff !important; border:none; border-radius:6px; padding:8px 8px; font-size:0.80rem; font-weight:900; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:4px; white-space:nowrap; box-shadow:0 2px 6px rgba(22,163,74,0.3);">
                <span>📖</span> <span>डायरी में जोड़ें</span>
              </button>
            `}
            <button type="button" onclick="event.stopPropagation(); window.AarogyamETailer.directFillToEntryForm('${e.mobile}')" style="flex:1; background:#0052cc !important; color:#ffffff !important; border:none; border-radius:6px; padding:8px 8px; font-size:0.80rem; font-weight:900; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:4px; white-space:nowrap; box-shadow:0 2px 6px rgba(0,82,204,0.3);">
              <span>➕</span> <span>एंट्री फॉर्म</span>
            </button>
            <button type="button" onclick="event.stopPropagation(); window.AarogyamETailer.directFillToKhataForm('${e.mobile}')" style="flex:1; background:#dc2626 !important; color:#ffffff !important; border:none; border-radius:6px; padding:8px 8px; font-size:0.80rem; font-weight:900; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:4px; white-space:nowrap; box-shadow:0 2px 6px rgba(220,38,38,0.3);">
              <span>💳</span> <span>खाता</span>
            </button>
          </div>
        </div>
      `;
    }).join('');

    listWrap.innerHTML = itemsHtml;
  }

  // Live Saved Contacts List on pages/myteam.html (Searchable, Paginated 10/page, Edit & Delete)
  let entryPageCurrentPage = 1;
  let entryPageSearchQuery = '';


  // Helper: Get Hidden Mobiles
  function getHiddenMobilesSet() {
    let list = [];
    try { list = JSON.parse(localStorage.getItem(getScopedDiaryKey('AI_HIDDEN_CONTACTS')) || '[]'); } catch (_) { }
    return new Set(list.map(m => sanitize10DigitMobile(m)).filter(Boolean));
  }

  function hideDiaryEntry(idOrMob) {
    const raw = String(idOrMob || '');
    const cleanMob = sanitize10DigitMobile(raw);
    const isConfirmed = (typeof window !== "undefined" && typeof window.confirm === "function") ? window.confirm("क्या आप वाकई इस संपर्क को सूची से छिपाना (Hide) चाहते हैं? यह संपर्क फॉलो-अप सूची से हट जाएगा और डेटा पूर्णतः सुरक्षित रहेगा।") : true;
    if (!isConfirmed) return;

    const hiddenKey = getScopedDiaryKey('AI_HIDDEN_CONTACTS');
    let hidden = [];
    try { hidden = JSON.parse(localStorage.getItem(hiddenKey) || '[]'); } catch (_) { }
    const toAdd = cleanMob || raw;
    if (toAdd && !hidden.includes(toAdd)) {
      hidden.push(toAdd);
      localStorage.setItem(hiddenKey, JSON.stringify(hidden));
      markMyTeamCloudDirty();
    }
    showToast("✓ संपर्क छिपा दिया गया है (Follow-up से हटा दिया गया)।", "info");
    renderEntryPageContactList(entryPageCurrentPage);
    if (typeof renderDiaryFollowups === 'function') renderDiaryFollowups();
  }

  function unhideAllContacts() {
    localStorage.removeItem(getScopedDiaryKey('AI_HIDDEN_CONTACTS'));
    markMyTeamCloudDirty();
    showToast("✓ सभी छिपे संपर्क पुनः दृश्यमान हो गए हैं।", "success");
    renderEntryPageContactList(1);
    if (typeof renderDiaryFollowups === 'function') renderDiaryFollowups();
  }

  function renderEntryPageContactList(page = 1, searchQuery = '') {
    const listWrap = document.getElementById('entryPageContactsContainer');
    const badgeEl = document.getElementById('entryPageContactsTotalBadge');
    const paginationEl = document.getElementById('entryPagePaginationControls');
    if (!listWrap) return;

    if (page !== undefined && page !== null) entryPageCurrentPage = Number(page) || 1;
    if (searchQuery !== undefined && searchQuery !== null) entryPageSearchQuery = (searchQuery + '').toLowerCase().trim();

    // STRICT: Only show contacts actually saved in the local diary
    const hiddenSet = getHiddenMobilesSet();
    const netMobSetList = new Set(
      ((window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getAllLoadedNetworkNodes === 'function')
        ? window.AarogyamTeamNetwork.getAllLoadedNetworkNodes()
        : []).map(n => sanitize10DigitMobile(n.member_mobile)).filter(m => m.length === 10)
    );
    const dedupContactMap = new Map();
    getLocalDiaryEntries().forEach(e => {
      const m = sanitize10DigitMobile(e.mobile || '');
      if (hiddenSet.has(m)) return;
      const k = m.length === 10 ? m : String(e.id || Math.random());
      if (!dedupContactMap.has(k)) {
        const copy = Object.assign({}, e);
        if (m.length === 10 && netMobSetList.has(m)) {
          copy.is_network_member = true;
          copy.type = 'team';
          copy.promoted_to_team = true;
          copy.cross_line_locked = false;
        }
        dedupContactMap.set(k, copy);
      }
    });
    const allItems = Array.from(dedupContactMap.values());
    const q = entryPageSearchQuery;

    const filtered = allItems.filter(e => {
      if (!q) return true;
      return (e.name && e.name.toLowerCase().includes(q)) ||
        (e.mobile && e.mobile.includes(q)) ||
        (e.place && e.place.toLowerCase().includes(q)) ||
        (e.need && e.need.toLowerCase().includes(q)) ||
        (e.sub_item_title && e.sub_item_title.toLowerCase().includes(q));
    });

    if (badgeEl) badgeEl.textContent = `${filtered.length} संपर्क`;

    if (filtered.length === 0) {
      listWrap.innerHTML = `
        <div style="text-align:center; padding:24px; color:#64748b; font-size:0.85rem; background:#ffffff; border-radius:10px; border:1px dashed #cbd5e1;">
          <div style="font-size:1.8rem; margin-bottom:4px;">📭</div>
          <strong style="color:#0f172a; display:block;">कोई संपर्क नहीं मिला</strong>
          <span style="font-size:0.75rem; color:#64748b; margin-top:2px; display:block;">नया नाम और नंबर ऊपर फ़ॉर्म में भरकर 'डायरी में सुरक्षित करें' दबाएं।</span>
        </div>
      `;
      if (paginationEl) paginationEl.innerHTML = '';
      return;
    }

    const pageSize = 10;
    const totalPages = Math.ceil(filtered.length / pageSize);
    if (entryPageCurrentPage > totalPages) entryPageCurrentPage = totalPages;
    if (entryPageCurrentPage < 1) entryPageCurrentPage = 1;

    const startIndex = (entryPageCurrentPage - 1) * pageSize;
    const pageItems = filtered.slice(startIndex, startIndex + pageSize);

    listWrap.innerHTML = pageItems.map((item, idx) => {
      let typeLabel = '🌾 Survey / Consumer';
      let typeBg = '#eff6ff';
      let typeColor = '#1d4ed8';
      const safeUpLabel = String(item.locked_upline_name || item.locked_upline_cid || 'Cross-Line').replace(/[<>&"]/g, c => ({ '<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;' }[c]));
      if (item.is_network_member || item.promoted_to_team) {
        typeLabel = '🌳 मेरी टीम Network';
        typeBg = '#ecfdf5';
        typeColor = '#15803d';
      } else if (item.cross_line_locked) {
        typeLabel = `🔒 अन्य टीम (${safeUpLabel}) • केवल फ़ॉलो-अप`;
        typeBg = '#fff1f2';
        typeColor = '#be123c';
      } else if (item.source === 'khata') {
        typeLabel = '📕 बहीखाता';
        typeBg = '#fef2f2';
        typeColor = '#dc2626';
      } else if (item.type === 'team') {
        typeLabel = '🤝 टीम साथी';
        typeBg = '#f0fdf4';
        typeColor = '#16a34a';
      } else if (item.type === 'autoship') {
        typeLabel = '🎁 ऑटो कंज्यूमर (AC)';
        typeBg = '#faf5ff';
        typeColor = '#7c3aed';
      }
      const placeText = item.place ? `📍 ${item.place}` : '';
      const needText = item.need ? ` • ${item.need}` : '';

      const cMob10 = sanitize10DigitMobile(item.mobile || '');
      const cIdSafe = String(item.id || cMob10 || '');
      const cLogsCnt = Array.isArray(item.activity_log) ? item.activity_log.length : 0;

      return `
        <div style="background:#ffffff; border:2px solid #000000; border-radius:10px; padding:12px; box-shadow:0 2px 6px rgba(0,0,0,0.06); margin-bottom:8px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
            <div style="flex:1; min-width:0;">
              <div style="display:flex; align-items:center; gap:6px; margin-bottom:4px; flex-wrap:wrap;">
                <strong style="font-size:1.02rem; color:#000000 !important; font-weight:900 !important; letter-spacing:-0.2px;">${startIndex + idx + 1}. ${item.name}</strong>
                <span style="background:${typeBg} !important; color:${typeColor} !important; font-size:0.74rem !important; font-weight:900 !important; padding:2px 8px; border-radius:6px; border:1.5px solid ${typeColor} !important;">${typeLabel}</span>
              </div>
              <div style="font-size:0.86rem; color:#000000 !important; font-weight:800 !important; line-height:1.4;">
                <span style="color:#000000 !important; font-weight:900 !important;">📞 +91 ${item.mobile}</span>
                ${item.place ? `<span style="color:#000000 !important; font-weight:800 !important;"> • 📍 ${item.place}</span>` : ''}
                ${item.need ? `<div style="color:#000000 !important; font-weight:800 !important; font-size:0.80rem; margin-top:2px;">• ${item.need}</div>` : ''}
              </div>
            </div>
            <div style="display:flex; gap:5px; flex-shrink:0;">
              <button type="button" onclick="window.AarogyamETailer.openEditCategoryModal('${cIdSafe}', '${item.mobile}')" title="एडिट करें"
                style="background:#eff6ff !important; color:#0052cc !important; border:1px solid #93c5fd !important; border-radius:6px; padding:5px 8px; font-size:0.74rem !important; font-weight:800 !important; cursor:pointer;">
                ✏️ एडिट
              </button>
              <button type="button" onclick="window.AarogyamETailer.hideDiaryEntry('${cIdSafe}')" title="छिपाएं (Hide)"
                style="background:#f1f5f9 !important; color:#475569 !important; border:1px solid #cbd5e1 !important; border-radius:6px; padding:5px 8px; font-size:0.74rem !important; font-weight:800 !important; cursor:pointer;">
                👁️‍🗨️ छिपाएं
              </button>
            </div>
          </div>
          ${buildUnifiedCardActionBar({
            contactId: cIdSafe,
            mobile: cMob10,
            historyCount: cLogsCnt,
            remarkJs: item.is_network_member
              ? `window.AarogyamETailer.openCallRemarkModalForContact('${cIdSafe}', '${cMob10}')`
              : `window.AarogyamETailer.openRemarkAndPlanModal('${cIdSafe}', '${cMob10}')`,
            waJs: item.is_network_member
              ? `window.AarogyamETailer.openNetworkCardWhatsApp('${cMob10}')`
              : `window.AarogyamETailer.openUnifiedCardWhatsApp('${cIdSafe}', '${cMob10}')`
          })}
        </div>
      `;
    }).join('');

    // Pagination controls
    if (paginationEl) {
      if (totalPages <= 1) {
        paginationEl.innerHTML = `
          <span style="font-size:0.78rem; color:#64748b; font-weight:700;">कुल ${filtered.length} में से 1-${filtered.length} दिखाए जा रहे हैं</span>
        `;
      } else {
        paginationEl.innerHTML = `
          <button type="button" onclick="window.AarogyamETailer.renderEntryPageContactList(${entryPageCurrentPage - 1})"
            ${entryPageCurrentPage === 1 ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : 'style="cursor:pointer;"'}
            style="background:#ffffff; border:1.5px solid #cbd5e1; border-radius:6px; padding:6px 12px; font-size:0.80rem; font-weight:800; color:#0f172a;">
            ← पिछला
          </button>
          <span style="font-size:0.82rem; font-weight:800; color:#0f172a;">
            पृष्ठ ${entryPageCurrentPage} / ${totalPages}
          </span>
          <button type="button" onclick="window.AarogyamETailer.renderEntryPageContactList(${entryPageCurrentPage + 1})"
            ${entryPageCurrentPage === totalPages ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : 'style="cursor:pointer;"'}
            style="background:#ffffff; border:1.5px solid #cbd5e1; border-radius:6px; padding:6px 12px; font-size:0.80rem; font-weight:800; color:#0f172a;">
            अगला →
          </button>
        `;
      }
    }
  }

  function selectContactFromDiary(mobile) {
    const contact = findContactAnywhere(mobile);
    if (!contact) return;
    markContactSelected(mobile);

    if (currentPickerTarget === 'team_tree') {
      closeDiaryContactPicker();
      if (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.openAddFromContactForTree === 'function') {
        window.AarogyamTeamNetwork.openAddFromContactForTree(contact.name || '', contact.mobile || '');
      }
      return;
    } else if (currentPickerTarget === 'kb_party') {
      if (document.getElementById('kbPartyName')) document.getElementById('kbPartyName').value = contact.name || '';
      if (document.getElementById('kbPartyMobile')) document.getElementById('kbPartyMobile').value = contact.mobile || '';
      if (document.getElementById('kbPartyPlace')) document.getElementById('kbPartyPlace').value = contact.place || '';
      handleKbMobileAutoLookup(contact.mobile);
    } else if (currentPickerTarget === 'khata') {
      if (document.getElementById('tab2KhataName')) document.getElementById('tab2KhataName').value = contact.name || '';
      if (document.getElementById('tab2KhataMobile')) document.getElementById('tab2KhataMobile').value = contact.mobile || '';
      if (document.getElementById('tab2KhataPlace')) document.getElementById('tab2KhataPlace').value = contact.place || '';
    } else {
      if (document.getElementById('diaryInputName')) document.getElementById('diaryInputName').value = contact.name || '';
      if (document.getElementById('diaryInputMobile')) document.getElementById('diaryInputMobile').value = contact.mobile || '';
      if (document.getElementById('diaryInputPlace')) document.getElementById('diaryInputPlace').value = contact.place || '';
      if (contact.type && typeof setEntityType === 'function') setEntityType(contact.type);
      if (contact.crop_name && document.getElementById('diaryCropName')) document.getElementById('diaryCropName').value = contact.crop_name;
      if (contact.netsurf_id && document.getElementById('diaryInputNetsurfId')) document.getElementById('diaryInputNetsurfId').value = contact.netsurf_id;
    }

    closeDiaryContactPicker();
  }

  async function pickFromPhonebook(targetMode = 'main') {
    currentPickerTarget = targetMode;
    openDiaryContactPicker(targetMode, 'phonebook');
  }

  // 2. MARKETING HUB & 1-TAP AUTOMATION ENGINE (MATCHING SCREENSHOT)
  let currentAutomationMode = 'whatsapp';
  let attachedImageFileName = '';
  let hubCurrentQueueIndex = 0;
  let hubSentCount = 0;

  let hubCatalogLoadedFromJson = false;

  function formatCleanProductOptionName(rawName, cat) {
    let s = String(rawName || '').replace(/\|[^|]*MRP[^|]*\|?/gi, '').replace(/\|/g, ' ').replace(/\(कॉपी\)/gi, '').trim();
    // Prefer clean concise title inside parentheses if Hindi + English both exist and English is cleaner, OR keep concise short name
    const parenMatch = s.match(/\(([^()]{3,42})\)/);
    if (parenMatch && /^[A-Za-z0-9\s'&-]+$/.test(parenMatch[1].trim())) {
      s = parenMatch[1].trim();
    }
    // Strip repetitive trailing pack/unit clutter for crisp single-line uniform display
    s = s
      .replace(/^Naturamore\s+/i, (m, off, str) => (/For (Women|Kids)|Active|Original|Pre Meal|Muscular/i.test(str) ? 'Naturamore ' : ''))
      .replace(/\b(New|Pack Of \d+|Capsules?|Tablets?|Rejuvenating)\b/gi, '')
      .replace(/\b\d+\s*(NOS|MLT|GMS|GRAM|GM|KG|ML|LTR)\b/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (/Pet-Vet Advanced Cattle Feed/i.test(s)) s = 'Pet-Vet CFC Plus';
    if (/Multi Vitamin For Women/i.test(s)) s = 'Multi Vitamin Women';
    if (/Multi Vitamin For Men/i.test(s)) s = 'Multi Vitamin Men';
    if (/Active Chocolate Flavour/i.test(s)) s = 'Naturamore Chocolate';
    if (/Original Vanilla Flavour/i.test(s)) s = 'Naturamore Vanilla';
    if (/Pre Meal Nutrition/i.test(s)) s = 'Pre Meal Nutrition';
    if (/Muscular Pain Relief/i.test(s)) s = 'Muscular Pain Relief Gel';
    if (/Spot Eraser Anti Pigmentation Cream/i.test(s)) s = 'Spot Eraser Cream';
    if (/Vitamin Therapy Professional Facial Kit/i.test(s)) s = 'Vitamin Therapy Facial Kit';
    if (/Biofit Pro Stimrich/i.test(s)) s = 'Biofit Pro Stimrich';
    else if (/Biofit Stimrich/i.test(s)) s = 'Biofit Stimrich';
    if (/Biofit Bio-99/i.test(s)) s = 'Biofit Bio-99';
    if (/Biofit Shet/i.test(s)) s = 'Biofit Shet';
    if (/Biofit Culture/i.test(s)) s = 'Biofit Culture';
    if (/Clean & More Fabric Wash/i.test(s)) s = 'Fabric Wash & Conditioner';
    if (/Clean & More Dish Washing/i.test(s)) s = 'Dish Washing Liquid';
    if (/Clean & More Multi-Purpose/i.test(s)) s = 'Multi-Purpose Home Cleaner';
    s = s.replace(/^[-\s]+|[-\s]+$/g, '');
    if (s.length > 34) s = s.slice(0, 33).trim() + '…';
    return s || String(rawName || 'उत्पाद').trim();
  }

  function formatCleanPromoPageName(rawName, url) {
    let s = String(rawName || '').replace(/\([^)]*\)/g, '').replace(/[❤️🩺🌾☀️🍎🌸🌱🐄🐟🐔🐕🐐🚀💼📦📚🎥]/g, '').trim();
    if (!s && url) s = url.split('/').pop().replace('.html', '').replace(/-/g, ' ');
    if (s.length > 36) s = s.slice(0, 35).trim() + '…';
    return s;
  }

  function getCategoryEmojiHook(hubKey, cleanTitle) {
    const t = cleanTitle || '';
    if (hubKey === 'health_wellness') return `🌿 "${t}" — रोज़ाना प्राकृतिक पोषण, बेहतर ऊर्जा और अंदरूनी सुरक्षा का भरोसेमंद साथ!`;
    if (hubKey === 'beauty_care') return `✨ "${t}" — बिना केमिकल के त्वचा, बालों और मुस्कान की प्राकृतिक देखभाल!`;
    if (hubKey === 'pashupalan') return `🐄 "${t}" — दूध व फैट बढ़ाने, बेहतर पाचन और पशु-मत्स्य स्वास्थ्य का कारगर फॉर्मूला!`;
    if (hubKey === 'crop_doctor') return `🌱 "${t}" — रासायनिक खर्च घटाकर मिट्टी व फसल की पैदावार बढ़ाने की जैविक ताकत!`;
    if (hubKey === 'home_care') return `🏡 "${t}" — सुरक्षित, खुशबूदार और परिवार-अनुकूल स्वच्छ घर के लिए स्मार्ट चुनाव!`;
    if (hubKey === 'health_promo') return `🩺 "${t}" पर आधारित प्रमाणित घरेलू व आयुर्वेदिक समाधान जानें!`;
    if (hubKey === 'agri_promo') return `🌾 "${t}" — कम लागत में अधिक उत्पादन व फसल सुरक्षा की संपूर्ण गाइड!`;
    if (hubKey === 'pashu_promo') return `🥛 "${t}" — डेयरी व पशुपालन से दोगुनी आमदनी बढ़ाने का आधुनिक तरीका!`;
    if (hubKey === 'netsurf_promo') return `🚀 "${t}" — अपने वर्तमान काम के साथ सुरक्षित व सम्मानजनक डिजिटल आय का अवसर!`;
    return `✨ ${t} — प्रमाणित एवं उपयोगी समाधान!`;
  }

  function toAbsSiteUrl(pathOrUrl) {
    const raw = String(pathOrUrl || '').trim();
    if (!raw) return 'https://aarogyamindia.online';
    if (/^https?:\/\//i.test(raw)) return raw;
    return 'https://aarogyamindia.online' + (raw.startsWith('/') ? raw : '/' + raw);
  }

  const hubCatalogData = {
    company_plan: [
      { id: "cp_catalog", title: "📦 मुख्य उत्पाद कैटलॉग", link: "https://aarogyamindia.online/categories/netsurf-products.html", benefit: "100% प्राकृतिक, जैविक व प्रमाणित परिणामों वाले उत्पादों का संपूर्ण कैटलॉग।" },
      { id: "cp_pathfinder", title: "🎯 Q3 पाथफ़ाइंडर प्लान", link: "https://aarogyamindia.online/categories/netsurf-pathfinder.html", benefit: "Q3 पाथफ़ाइंडर बिज़नेस प्लान, टीमफेस्ट क्लब व शानदार इंसेंटिव रिवार्ड्स।" },
      { id: "cp_appeal", title: "💼 पार्ट-टाइम बिज़नेस अवसर", link: "https://aarogyamindia.online/categories/netsurf.html", benefit: "अपने वर्तमान काम के साथ पार्ट-टाइम में प्रोडक्ट-बेस्ड काम करके निरंतर अतिरिक्त आमदनी।" }
    ],
    business_plan: [
      { id: "cp_catalog", title: "📦 मुख्य उत्पाद कैटलॉग", link: "https://aarogyamindia.online/categories/netsurf-products.html", benefit: "100% प्राकृतिक, जैविक व प्रमाणित परिणामों वाले उत्पादों का संपूर्ण कैटलॉग।" },
      { id: "cp_pathfinder", title: "🎯 Q3 पाथफ़ाइंडर प्लान", link: "https://aarogyamindia.online/categories/netsurf-pathfinder.html", benefit: "Q3 पाथफ़ाइंडर बिज़नेस प्लान, टीमफेस्ट क्लब व शानदार इंसेंटिव रिवार्ड्स।" },
      { id: "cp_appeal", title: "💼 पार्ट-टाइम बिज़नेस अवसर", link: "https://aarogyamindia.online/categories/netsurf.html", benefit: "अपने वर्तमान काम के साथ पार्ट-टाइम में प्रोडक्ट-बेस्ड काम करके निरंतर अतिरिक्त आमदनी।" }
    ],
    crop_doctor: [
      { id: "ns_agri_stimrich", title: "Biofit Stimrich", link: "https://aarogyamindia.online/categories/netsurf-products.html?prod=ns_agri_stimrich", benefit: "बीज अंकुरण, फुटाव, शाखाएं और उपज में 25-40% बढ़ोत्तरी करता है।", image: "/images/products/Biofit Stimrich.webp" },
      { id: "ns_agri_bio99", title: "Biofit Bio-99", link: "https://aarogyamindia.online/categories/netsurf-products.html?prod=ns_agri_bio99", benefit: "दवा को पत्तियों पर चिपकाता है और स्प्रे की बर्बादी 40% तक कम करता है।", image: "/images/products/Biofit Bio-99.webp" },
      { id: "ns_agri_shet", title: "Biofit Shet", link: "https://aarogyamindia.online/categories/netsurf-products.html?prod=ns_agri_shet", benefit: "मिट्टी के मित्र जीवाणुओं को जगाकर जमीन को उपजाऊ और भुरभुरी बनाता है।", image: "/images/products/Biofit Shet.webp" },
      { id: "ns_agri_wrapup", title: "Biofit Wrapup", link: "https://aarogyamindia.online/categories/netsurf-products.html?prod=ns_agri_wrapup", benefit: "फसल पर प्राकृतिक सुरक्षा कवच बनाकर फफूंद और रोगों से बचाता है।", image: "/images/products/Biofit Wrapup.webp" },
      { id: "ns_agri_npk", title: "Biofit NPK", link: "https://aarogyamindia.online/categories/netsurf-products.html?prod=ns_agri_npk", benefit: "नाइट्रोजन, फास्फोरस व पोटाश को जमीन से पौधों तक पहुंचाता है।", image: "/images/products/Biofit NPK.webp" }
    ],
    beauty_care: [
      { id: "ns_prod_98099", title: "Spot Eraser Cream", link: "https://aarogyamindia.online/categories/netsurf-products.html?prod=ns_prod_98099", benefit: "चेहरे की झाइयों, डार्क स्पॉट्स और काले धब्बों को हटाकर प्राकृतिक निखार दे।" },
      { id: "ns_herbs_antiacne", title: "Anti Acne Gel", link: "https://aarogyamindia.online/categories/netsurf-products.html?prod=ns_herbs_antiacne", benefit: "मुंहासों, दानों और तैलीय त्वचा से प्राकृतिक सुरक्षा प्रदान करता है।" },
      { id: "ns_herbs_hairoil", title: "Scalp Renaissance Hair Nutriment", link: "https://aarogyamindia.online/categories/netsurf-products.html?prod=ns_herbs_hairoil", benefit: "बालों की जड़ों को पोषण देकर झड़ना रोके और बालों को घना बनाए।" }
    ],
    health_wellness: [
      { id: "ns_health_joint", title: "Joint Care", link: "https://aarogyamindia.online/categories/netsurf-products.html?prod=ns_health_joint", benefit: "कार्टिलेज को मजबूत कर जोड़ों के पुराने दर्द और सूजन में राहत देता है।" },
      { id: "ns_health_men", title: "Men's Wellness", link: "https://aarogyamindia.online/categories/netsurf-products.html?prod=ns_health_men", benefit: "शारीरिक दुर्बलता दूर कर दिन भर चुस्ती, फुर्ती और ताकत बनाए रखता है।" },
      { id: "ns_health_sugar", title: "Lifestyle Plus", link: "https://aarogyamindia.online/categories/netsurf-products.html?prod=ns_health_sugar", benefit: "ब्लड शुगर संतुलन और मेटाबॉलिज्म को स्वस्थ रखने में सहायक।" }
    ],
    pashupalan: [
      { id: "ns_cattle_cfc", title: "Pet-Vet CFC Plus", link: "https://aarogyamindia.online/categories/netsurf-products.html?prod=ns_cattle_cfc", benefit: "दूध में 1 से 2 लीटर की वृद्धि, फैट में बढ़ोत्तरी और पशु को स्वस्थ रखता है।" },
      { id: "ns_prod_00027", title: "Pet-Vet Breed", link: "https://aarogyamindia.online/categories/netsurf-products.html?prod=ns_prod_00027", benefit: "पशुओं की प्रजनन क्षमता, रोग प्रतिरोधक शक्ति और तंदुरुस्ती बढ़ाता है।" }
    ],
    home_care: [
      { id: "hc_fabric", title: "Fabric Wash & Conditioner", link: "https://aarogyamindia.online/categories/netsurf-products.html?cat=clean_more", benefit: "कपड़ों के रंग और कोमलता की रक्षा करने वाला बायो-डीग्रेडेबल लिक्विड।" },
      { id: "hc_dish", title: "Dish Washing Liquid", link: "https://aarogyamindia.online/categories/netsurf-products.html?cat=clean_more", benefit: "हाथों की सुरक्षा के साथ बर्तनों की चमकदार सफाई।" },
      { id: "hc_cleaner", title: "Multi-Purpose Home Cleaner", link: "https://aarogyamindia.online/categories/netsurf-products.html?cat=clean_more", benefit: "केमिकल-मुक्त खुशबूदार फर्श व घर की सुरक्षित सफाई।" }
    ],
    health_promo: [
      { id: "page_health_diabetes", title: "मधुमेह (डायबिटीज) केयर", link: "https://aarogyamindia.online/health/diabetes.html", benefit: "शुगर नियंत्रण व प्राकृतिक जीवनशैली पर संपूर्ण हेल्थ गाइड।" },
      { id: "page_health_joint_care", title: "जोड़ों का दर्द व गठिया केयर", link: "https://aarogyamindia.online/health/joint-care.html", benefit: "घुटनों, कमर व जोड़ों के दर्द से राहत की प्रमाणित जानकारी।" }
    ],
    agri_promo: [
      { id: "page_agri_kharif", title: "खरीफ फसल हब", link: "https://aarogyamindia.online/agriculture/kharif-crops.html", benefit: "धान, सोयाबीन, मक्का व कपास में कम लागत व अधिक पैदावार गाइड।" },
      { id: "page_agri_rabi", title: "रबी फसल हब", link: "https://aarogyamindia.online/agriculture/rabi-crops.html", benefit: "गेहूं, चना, सरसों व आलू की उन्नत जैविक खेती गाइड।" }
    ],
    pashu_promo: [
      { id: "page_cattle_care", title: "पशुपालन व दुग्ध उत्पादन हब", link: "https://aarogyamindia.online/pashu-palan.html", benefit: "गाय-भैंस का दूध, फैट व पशु स्वास्थ्य बढ़ाने का डेयरी हब।" }
    ],
    netsurf_promo: [
      { id: "page_netsurf_career", title: "नेटसर्फ बिज़नेस व करियर हब", link: "https://aarogyamindia.online/categories/netsurf.html", benefit: "पार्ट-टाइम प्रोडक्ट आधारित डिजिटल बिज़नेस व आय अवसर।" },
      { id: "page_netsurf_pathfinder", title: "Q3 पाथफ़ाइंडर (TeamFest)", link: "https://aarogyamindia.online/categories/netsurf-pathfinder.html", benefit: "टीमफेस्ट ऑफर, रिवार्ड्स व रॉकस्टार प्रमोशन गाइड।" },
      { id: "page_netsurf_products", title: "सम्पूर्ण नेटसर्फ कैटलॉग", link: "https://aarogyamindia.online/categories/netsurf-products.html", benefit: "सभी प्रमाणित उत्पादों की जानकारी, कीमत व परामर्श हब।" }
    ],
    tube_videos: [
      { id: "VID_187128", title: "जोड़ों के दर्द से राहत का अनुभव", link: "https://youtube.com/shorts/-SPS50UQPjA", benefit: "नेचुरामोरे जॉइंट केयर से घुटनों व जोड़ों के दर्द में अद्भुत राहत।" },
      { id: "VID_266689", title: "15 दिन में दूध बढ़ाने का तरीका", link: "https://youtu.be/xwZ3gV_PIa8", benefit: "Pet-Vet CFC Plus से गाय-भैंस का दूध व फैट बढ़ाने का प्रमाणित परिणाम।" }
    ],
    ebooks_guides: [
      { id: 'BK001', title: 'खरीफ मास्टर गाइड 2026', link: 'https://aarogyamindia.online/ebooks/kharif-master-guide-2026.html', benefit: 'सोयाबीन, धान, मक्का व कपास की संपूर्ण वैज्ञानिक व जैविक मार्गदर्शिका।' },
      { id: 'BK002', title: 'खेती का डॉक्टर', link: 'https://aarogyamindia.online/ebooks/kheti-dr.html', benefit: 'फसलों के रोग, कीट पहचान व जैविक निदान की संपूर्ण ई-बुक।' }
    ],
    id_activation: [
      {
        id: 'act_lifetime_99',
        title: '⚡ Inactive ID ₹99 ई-बुक से लाइफटाइम Active करें',
        link: 'https://aarogyamindia.online/ebooks/my-library.html?tab=available#available',
        benefit: 'आपकी आरोग्यम ID अभी इनएक्टिव है। मात्र ₹99 की कोई 1 ई-बुक लेते ही आपकी ID लाइफटाइम Active हो जाएगी — जिससे Share ID रेफ़रल अनलॉक, 10% वॉलेट बचत, रोज़ 200 सखी AI सवाल व 100 लीड सर्च चालू हो जाएंगे!'
      },
      {
        id: 'act_second_book',
        title: '📚 दूसरी (2nd) ई-बुक से ID Active + नया ज्ञान पाएं',
        link: 'https://aarogyamindia.online/store.html',
        benefit: 'यदि आपने पहले 1 ई-बुक देखी थी या ID अभी इनएक्टिव है, तो आज अपनी दूसरी (2nd) उपयोगी ई-बुक (खेती का डॉक्टर / रबी-खरीफ / पशुपालन / हेल्थ) मात्र ₹99 में लेकर अपनी ID तुरंत Active करें व अतिरिक्त वॉलेट लाभ पाएं!'
      },
      {
        id: 'act_free_lead_100',
        title: '🔎 Active पावर: रोज़ 100 फ्री लीड्स व ई-टेलर कमाई खोलें',
        link: 'https://aarogyamindia.online/pages/myteam-leads.html',
        benefit: 'Inactive ID में सर्च सीमित रहती है। ₹99 से Active बनते ही आप रोज़ 100 नए किसान/ग्राहक नंबर निकालकर बिना दुकान व बिना स्टॉक ई-टेलर आय शुरू कर सकते हैं!'
      }
    ],
    // सुविचार, शायरी व प्रेरणा संदेश (24 आकर्षक टेम्पलेट)
    suvichar: [
      {
        id: 'ag_001',
        title: '🌾 फसल पैदावार 30% बढ़ाएं',
        hook: '🌾 क्या आपकी फसल में पीलापन या इल्ली की समस्या है?\nरासायनिक दवाओं का भारी खर्च बंद करें और जैविक तकनीक से फसल की पैदावार 30% तक बढ़ाएं।',
        shayari: 'पसीने की हर बूंद से जो सींचता है धरा को, वही अन्नदाता भरता है हर घर के थाल को। 🌱',
        cta: '👉 पूरी जानकारी व निःशुल्क फसल सलाह यहाँ देखें:'
      },
      {
        id: 'ag_002',
        title: '👨‍🌾 कीटनाशक खर्च आधा करने का सूत्र',
        hook: '👨‍🌾 रासायनिक खाद से सख्त होती ज़मीन को फिर से उपजाऊ बनाएं और लागत घटाकर मुनाफ़ा बढ़ाएं!',
        shayari: 'माटी सोना उगलेगी, जब जैविक खाद अपनाओगे; खुशहाली घर आएगी, जब प्रकृति संग जुड़ जाओगे। 🌾',
        cta: '👉 जैविक कृषि गाइड यहाँ पढ़ें:'
      },
      {
        id: 'hl_001',
        title: '❤️ पहला सुख निरोगी काया',
        hook: '❤️ स्वास्थ्य ही जीवन की सबसे अनमोल पूंजी है। अपने परिवार को प्राकृतिक पोषण से सुरक्षित रखें।',
        shayari: 'पहला सुख निरोगी काया, दूजा सुख घर में हो माया — तन स्वस्थ तो हर सपना पूरा! 🌿',
        cta: '👉 परिवार हेतु प्राकृतिक स्वास्थ्य समाधान देखें:'
      },
      {
        id: 'mt_001',
        title: '🔥 हौसलों की नई उड़ान',
        hook: '🔥 हर बड़ा मुकाम छोटे मगर लगातार लिए गए क़दमों से ही हासिल होता है!',
        shayari: 'मंजिल उन्हीं को मिलती है जिनके सपनों में जान होती है, पंखों से कुछ नहीं होता, हौसलों से उड़ान होती है! 🦅',
        cta: '👉 आज की प्रेरणा व अवसर यहाँ देखें:'
      },
      {
        id: 'bz_001',
        title: '💼 आत्मनिर्भर कदम, पक्का भविष्य',
        hook: '💼 सही मार्गदर्शन और ईमानदार मेहनत के साथ हर दिन आपकी आय को नई ऊंचाई दे सकता है!',
        shayari: 'हिम्मत मत हारिए, शुरुआत छोटी सही मगर इरादा पक्का हो तो मंजिल जरूर मिलती है! 🚀',
        cta: '👉 अपना डिजिटल बिज़नेस सफर देखें:'
      },
      {
        id: 'gm_001',
        title: '☀️ ऊर्जावान शुभ प्रभात',
        hook: '☀️ एक नई सुबह, एक नया संकल्प — आपका हर प्रयास आज सफलता के और करीब पहुंचे!',
        shayari: 'जो धरती माता को जहर-मुक्त रखेगा, उसका अन्न अमृत बनेगा और परिवार सदा मुस्कुराएगा। 🌸',
        cta: '👉 आज का कृषि पंचांग व अपडेट देखें:'
      },
      {
        id: 'gn_001',
        title: '🌙 सपनों भरी शुभ रात्रि',
        hook: '🌙 आज की मेहनत के लिए आपका आभार — कल की सुबह आपके लिए नए अवसर लेकर आए!',
        shayari: 'सपने वो नहीं जो हम सोते हुए देखते हैं, सपने वो हैं जो हमें लक्ष्य पाने तक सोने नहीं देते। ✨',
        cta: '👉 आरोग्यम भारत संग जुड़े रहें:'
      },
      {
        id: 'ag_003',
        title: '🌱 स्वस्थ मिट्टी, अमीर किसान',
        hook: '🌱 धरती माँ जितनी उपजाऊ होगी, आने वाली पीढ़ियाँ उतनी ही समृद्ध और स्वस्थ रहेंगी!',
        shayari: 'मिट्टी की खुशबू में बसी है भारत की असली शान, जैविक खेती अपनाकर खुशहाल बने हमारा किसान। 🌿',
        cta: '👉 मिट्टी सुधार व बायोफिट गाइड देखें:'
      },
      {
        id: 'hl_002',
        title: '🩺 बीमारी से पहले सुरक्षा',
        hook: '🩺 बीमार होने के बाद इलाज कराने से सौ गुना बेहतर है — रोज़ाना सही पोषण से खुद को बचाना!',
        shayari: 'दवाओं के सहारे नहीं, प्रकृति के संग जीना सीखो; हर सुबह मुस्कुराहट और ऊर्जा के साथ उठो। 💚',
        cta: '👉 इम्यूनिटी व पोषण जानकारी देखें:'
      },
      {
        id: 'tm_001',
        title: '🤝 टीम एकता की ताक़त',
        hook: '🤝 अकेले चलकर रास्ता जल्दी थकाता है, लेकिन मजबूत टीम के साथ हर बड़ा लक्ष्य छोटा बन जाता है!',
        shayari: 'बूंद-बूंद से सागर बनता है और साथ-साथ चलने से काफिला — आइए मिलकर इतिहास रचें! 🏆',
        cta: '👉 टीम ग्रोथ व अवसर पोर्टल देखें:'
      },
      {
        id: 'mt_002',
        title: '⚡ आज का छोटा कदम = बड़ा बदलाव',
        hook: '⚡ कल पर टालने से लक्ष्य दूर होते हैं; आज किया गया एक कॉल या एक मुलाकात नई शुरुआत लाती है!',
        shayari: 'लहरों से डरकर नौका पार नहीं होती, कोशिश करने वालों की कभी हार नहीं होती। 🌊',
        cta: '👉 सफलता की अगली कड़ी यहाँ पढ़ें:'
      },
      {
        id: 'mt_003',
        title: '💎 हीरे जैसी चमक मेहनत से आती है',
        hook: '💎 चुनौतियाँ हर इंसान के जीवन में आती हैं, मगर जो डटा रहता है वही असली लीडर बनता है!',
        shayari: 'तपना तो पड़ेगा ही सूरज की तरह चमकने के लिए, बिना घिसे तो हीरा भी कोयला ही रहता है! ✨',
        cta: '👉 अपनी लीडरशिप यात्रा देखें:'
      },
      {
        id: 'bz_002',
        title: '📱 मोबाइल से स्मार्ट कमाई',
        hook: '📱 समय सबके पास 24 घंटे है — फर्क बस इतना है कि कोई इसे खर्च करता है और कोई इससे भविष्य बनाता है!',
        shayari: 'बदलाव तब शुरू होता है जब आप बहाने छोड़कर पहला कदम बढ़ाने की ठान लेते हैं। 🚀',
        cta: '👉 डिजिटल सिस्टम से जुड़ें:'
      },
      {
        id: 'hl_003',
        title: '👨‍👩‍👧 परिवार की मुस्कान सबसे ऊपर',
        hook: '👨‍👩‍👧 आपकी सेहत अच्छी रहेगी, तभी आप अपने माता-पिता और बच्चों के हर सपने को पूरा कर पाएंगे!',
        shayari: 'घर में हंसी-खुशी तभी खिलती है, जब हर सदस्य को सेहत और सुकून की सौगात मिलती है। 🏡',
        cta: '👉 परिवार वेलनेस केयर देखें:'
      },
      {
        id: 'tm_002',
        title: '🎯 लक्ष्य स्पष्ट तो जीत पक्की',
        hook: '🎯 जिस व्यक्ति के पास स्पष्ट मासिक लक्ष्य और रोज़ की डायरी है, उसे आगे बढ़ने से कोई नहीं रोक सकता!',
        shayari: 'निशाना साफ़ हो तो तीर जरूर लगता है; बस रोज़ अपने लक्ष्य को थोड़ा और तराशना पड़ता है! 🎯',
        cta: '👉 आज के स्मार्ट टूल्स देखें:'
      },
      {
        id: 'ds_001',
        title: '🥛 श्वेत क्रांति और डेयरी समृद्धि',
        hook: '🥛 पशुपालन सिर्फ़ शौक नहीं, बल्कि गाँव में रोज़ाना नकद आमदनी देने वाला सबसे टिकाऊ व्यापार है!',
        shayari: 'स्वस्थ पशु और भरपूर दूध से महके हर आँगन, पशुपालक की मेहनत से चमके हर गाँव-गली! 🐄',
        cta: '👉 दूध व फैट बढ़ाने के उपाय देखें:'
      },
      {
        id: 'mt_004',
        title: '🌟 खुद पर विश्वास रखें',
        hook: '🌟 दुनिया तब आप पर भरोसा करती है, जब आप सबसे पहले खुद के हुनर और मेहनत पर भरोसा करते हैं!',
        shayari: 'तू खुद की खोज में निकल, तू किस लिए हताश है; तू चल, तेरे वजूद की समय को भी तलाश है! 🔥',
        cta: '👉 आगे बढ़ने की दिशा यहाँ पाएं:'
      },
      {
        id: 'bz_003',
        title: '🌱 गुणवत्ता से बनता है भरोसा',
        hook: '🌱 जब किसी उत्पाद से सामने वाले को सच में फ़ायदा मिलता है, तो आपका व्यापार अपने-आप बढ़ता है!',
        shayari: 'रिश्ते और व्यापार दोनों भरोसे की नींव पर टिकते हैं — सेवा और ईमानदारी ही असली पहचान है। 🙏',
        cta: '👉 प्रमाणित उत्पाद सूची देखें:'
      },
      {
        id: 'gm_002',
        title: '🌞 हर सुबह नया मौका लाती है',
        hook: '🌞 बीता हुआ कल नहीं बदला जा सकता, पर आज की सुबह से आप नया इतिहास जरूर लिख सकते हैं!',
        shayari: 'मुस्कुराहट के साथ दिन की शुरुआत कीजिए, सकारात्मक सोच आधे काम आसान कर देती है। 😊',
        cta: '👉 आज की उपयोगी जानकारी देखें:'
      },
      {
        id: 'mt_005',
        title: '🏆 विजेता कभी रुकते नहीं',
        hook: '🏆 नाकामयाबी सिर्फ़ यह बताती है कि प्रयास और पूरे मन से करने की ज़रूरत है — हार मत मानिए!',
        shayari: 'पत्थर भी पिघल सकता है मेहनत की आंच से, बस कदम बढ़ाते रहो पूरे विश्वास से! 💪',
        cta: '👉 प्रेरणा व समाधान पोर्टल:'
      },
      {
        id: 'hl_004',
        title: '🦴 घुटने व कमर की ताक़त लौटाएं',
        hook: '🦴 दर्द के साथ समझौता मत कीजिए — सही प्राकृतिक पोषण से बुज़ुर्गों को भी चलती-फिरती खुशी दें!',
        shayari: 'सेहतमंद जीवन ही असली दौलत है; अपनों के दर्द में सहारा बनना सबसे बड़ा पुण्य है। 🌿',
        cta: '👉 जॉइंट केयर गाइड देखें:'
      },
      {
        id: 'tm_003',
        title: '📣 सेवा भावना ही असली लीडरशिप',
        hook: '📣 जो लीडर अपनी टीम की जीत के लिए दिल से काम करता है, उसकी अपनी सफलता स्वतः बड़ी हो जाती है!',
        shayari: 'दूसरों का दीपक जलाने से अपनी रोशनी कम नहीं होती, बल्कि पूरा आँगन जगमगा उठता है! 🪔',
        cta: '👉 टीम लीडरशिप पोर्टल देखें:'
      },
      {
        id: 'ag_004',
        title: '🌾 बंपर फसल की स्मार्ट तैयारी',
        hook: '🌾 सही समय पर सही खाद और बीज उपचार से आपकी एक एकड़ ज़मीन भी दोगुना मुनाफ़ा दे सकती है!',
        shayari: 'जब विज्ञान और प्रकृति एक साथ चलते हैं, तब खेत में खुशियों के मोती खिलते हैं। ✨',
        cta: '👉 फसल सुरक्षा कैटलॉग देखें:'
      },
      {
        id: 'mt_006',
        title: '🚀 लगातार सीखते रहें, बढ़ते रहें',
        hook: '🚀 जो रोज़ 10 मिनट कुछ नया सीखता है, वह एक साल में भीड़ से मीलों आगे खड़ा होता है!',
        shayari: 'ज्ञान ही सबसे बड़ा हथियार है — जितना बांटेंगे, उतनी ही आपकी क़दर बढ़ेगी! 📚',
        cta: '👉 सीखने व बढ़ने का मंच:'
      }
    ],
    autoship_rem: [
      { id: 'as_monthly', title: 'ऑटो कंज्यूमर (AC) मासिक रिमाइंडर', text: 'नमस्ते! आपके 6-महीने ऑटोशिप लॉयल्टी प्लान का मासिक ऑर्डर तैयार है।' }
    ],
    khata_due: [
      { id: 'khata_bill_due', title: 'बहीखाता बकाया हिसाब रिमाइंडर', text: 'नमस्ते! आरोग्यम बहीखाता से आपका बकाया हिसाब दर्ज है। कृपया समय पर सहयोग करें।' }
    ]
  };

  async function loadFollowupHubCatalogData() {
    if (hubCatalogLoadedFromJson) return;
    const resolveJsonUrl = (rel) => {
      const origin = (typeof window !== 'undefined' && window.location && window.location.origin && !window.location.origin.startsWith('file:'))
        ? window.location.origin
        : 'https://aarogyamindia.online';
      return origin + rel + '?v=20261204';
    };
    const safeFetchJson = async (rel) => {
      try {
        const res = await fetch(resolveJsonUrl(rel), { cache: 'no-store' });
        if (res.ok) return await res.json();
      } catch (_) {}
      try {
        const res2 = await fetch('https://aarogyamindia.online' + rel + '?v=20261204');
        if (res2.ok) return await res2.json();
      } catch (_) {}
      return null;
    };

    try {
      const [prodJson, pagesJson, booksJson, vidJson] = await Promise.all([
        safeFetchJson('/data/netsurf-products-master.json'),
        safeFetchJson('/data/site-pages-config.json'),
        safeFetchJson('/data/books.json'),
        safeFetchJson('/data/webinar-recordings.json')
      ]);

      // 1. Products (Clean 1-line deduplicated titles per category + image + benefit)
      if (prodJson && Array.isArray(prodJson.products)) {
        const catBuckets = { health: [], herbs_more: [], cattle: [], agri: [], clean_more: [] };
        const seenNames = { health: new Set(), herbs_more: new Set(), cattle: new Set(), agri: new Set(), clean_more: new Set() };
        prodJson.products.forEach(p => {
          if (!p) return;
          let cat = String(p.category || '').trim().toLowerCase();
          if (cat === 'agriculture') cat = 'agri';
          if (!catBuckets[cat]) return;
          const cleanTitle = formatCleanProductOptionName(p.name, cat);
          const normKey = cleanTitle.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g, '');
          if (!cleanTitle || seenNames[cat].has(normKey)) return;
          seenNames[cat].add(normKey);
          const rawDesc = String(p.description || '').replace(/\s+/g, ' ').trim();
          const firstSentence = rawDesc ? (rawDesc.split(/[।\.\n]/)[0] || '').trim() : '';
          catBuckets[cat].push({
            id: p.id || ('prod_' + normKey),
            title: cleanTitle,
            fullName: String(p.name || cleanTitle).trim(),
            link: `https://aarogyamindia.online/categories/netsurf-products.html?prod=${encodeURIComponent(p.id || '')}`,
            benefit: firstSentence ? (firstSentence + '।') : getCategoryEmojiHook(cat === 'health' ? 'health_wellness' : (cat === 'herbs_more' ? 'beauty_care' : (cat === 'cattle' ? 'pashupalan' : (cat === 'clean_more' ? 'home_care' : 'crop_doctor'))), cleanTitle),
            image: p.image || '',
            mrp: p.mrp || ''
          });
        });
        if (catBuckets.health.length) hubCatalogData.health_wellness = catBuckets.health;
        if (catBuckets.herbs_more.length) hubCatalogData.beauty_care = catBuckets.herbs_more;
        if (catBuckets.cattle.length) hubCatalogData.pashupalan = catBuckets.cattle;
        if (catBuckets.agri.length) hubCatalogData.crop_doctor = catBuckets.agri;
        if (catBuckets.clean_more.length) hubCatalogData.home_care = catBuckets.clean_more;
      }

      // 2. Promotion Pages from site-pages-config.json (Dynamic SSOT - zero hardcoding)
      if (pagesJson && Array.isArray(pagesJson.sitePages)) {
        const healthP = [], agriP = [], pashuP = [], netsurfP = [], webPagesP = [];
        const seenUrls = new Set();
        pagesJson.sitePages.forEach(pg => {
          if (!pg || !pg.url || pg.status === 'disabled') return;
          const u = String(pg.url).trim();
          if (!u || seenUrls.has(u)) return;
          seenUrls.add(u);
          const absUrl = toAbsSiteUrl(u);
          const cat = String(pg.category || '').trim();
          const cleanName = formatCleanPromoPageName(pg.name || pg.og_title || pg.slug, u);
          const desc = String(pg.og_description || '').replace(/\s+/g, ' ').trim();
          const entry = {
            id: pg.id || ('pg_' + u.replace(/[^a-z0-9]/gi, '_')),
            title: cleanName,
            link: absUrl,
            benefit: desc ? (desc.slice(0, 140) + (desc.length > 140 ? '…' : '')) : getCategoryEmojiHook('health_promo', cleanName),
            image: pg.og_image || ''
          };
          webPagesP.push({ ...entry });
          if (cat === 'Healthcare Sub-page' || u === '/categories/health.html') {
            entry.benefit = desc || getCategoryEmojiHook('health_promo', cleanName);
            healthP.push(entry);
          } else if (cat === 'Agriculture' || u.startsWith('/agriculture/')) {
            entry.benefit = desc || getCategoryEmojiHook('agri_promo', cleanName);
            agriP.push(entry);
          } else if (cat === 'Livestock' || u.includes('pashu-palan')) {
            entry.benefit = desc || getCategoryEmojiHook('pashu_promo', cleanName);
            pashuP.push(entry);
          } else if (u.includes('netsurf') || u.includes('self-help')) {
            entry.benefit = desc || getCategoryEmojiHook('netsurf_promo', cleanName);
            netsurfP.push(entry);
          }
        });
        if (healthP.length) hubCatalogData.health_promo = healthP;
        if (agriP.length) hubCatalogData.agri_promo = agriP;
        if (pashuP.length) hubCatalogData.pashu_promo = pashuP;
        if (netsurfP.length) hubCatalogData.netsurf_promo = netsurfP;
        if (webPagesP.length) hubCatalogData.web_pages = webPagesP;
      }

      // 3. eBooks from data/books.json
      if (booksJson && Array.isArray(booksJson.books)) {
        const ebList = booksJson.books
          .filter(b => b && b.status !== 'disabled')
          .map(b => {
            const title = formatCleanPromoPageName(b.shortTitle || b.name || b.heading, '');
            const priceNote = b.offerPrice ? ` (विशेष कीमत केवल ₹${b.offerPrice})` : '';
            const feat = (b.seo && b.seo.description) ? String(b.seo.description).trim() : `${b.heading || title}${priceNote} — संपूर्ण व्यावहारिक व प्रमाणित डिजिटल ई-बुक।`;
            return {
              id: b.id || ('eb_' + title),
              title: title,
              link: toAbsSiteUrl(b.landingPage || (`/ebooks/book-landing.html?id=${encodeURIComponent(b.id || '')}`)),
              benefit: feat,
              image: b.cover || b.thumbnail || b.og_image || ''
            };
          });
        if (ebList.length) hubCatalogData.ebooks_guides = ebList;
      }

      // 4. AarogyamTube Recordings from data/webinar-recordings.json
      if (vidJson && Array.isArray(vidJson.recordings)) {
        const vidList = vidJson.recordings
          .filter(v => v && (v.video_url || v.url))
          .map(v => {
            const rawT = String(v.title || 'किसान परिणाम वीडियो').trim();
            const shortT = rawT.length > 44 ? rawT.slice(0, 43).trim() + '…' : rawT;
            return {
              id: v.id || ('VID_' + Math.random().toString(36).slice(2, 7)),
              title: shortT,
              fullTitle: rawT,
              link: v.video_url || v.url,
              benefit: `${rawT} (${v.speaker || 'आरोग्यम विशेषज्ञ'})`,
              image: v.thumbnail || ''
            };
          });
        if (vidList.length) hubCatalogData.tube_videos = vidList;
      }

      hubCatalogLoadedFromJson = true;
      const mainSel = document.getElementById('hubMainSubjectSelect');
      if (mainSel) {
        const currMain = mainSel.value || 'health_wellness';
        const prevSub = document.getElementById('hubSubItemSelect')?.value || '';
        handleMainSubjectChange(currMain);
        const subSel = document.getElementById('hubSubItemSelect');
        if (subSel && prevSub && Array.from(subSel.options).some(o => o.value === prevSub)) {
          subSel.value = prevSub;
          updateHubPreviewText();
        }
      }
      if (typeof populateDiarySubItemDropdown === 'function') {
        populateDiarySubItemDropdown(currentNeedCategory || 'crop_doctor');
      }
    } catch (e) {
      console.warn('Follow-up Hub JSON catalog load note:', e);
    }
  }

  function setAutomationMode(mode) {
    currentAutomationMode = mode === 'sms' ? 'sms' : 'whatsapp';
    const btnWa = document.getElementById('btnModeWhatsApp');
    const btnSms = document.getElementById('btnModeSms');
    const badge = document.getElementById('hubPreviewModeBadge');

    if (currentAutomationMode === 'whatsapp') {
      if (btnWa) {
        btnWa.style.setProperty('background', '#0f172a', 'important');
        btnWa.style.setProperty('color', '#ffffff', 'important');
        btnWa.style.setProperty('border', '1.5px solid #0f172a', 'important');
      }
      if (btnSms) {
        btnSms.style.setProperty('background', '#e0f2fe', 'important');
        btnSms.style.setProperty('color', '#0f172a', 'important');
        btnSms.style.setProperty('border', '1.5px solid #93c5fd', 'important');
      }
      if (badge) {
        badge.textContent = 'WHATSAPP';
        badge.style.color = '#15803d';
      }
    } else {
      if (btnWa) {
        btnWa.style.setProperty('background', '#e0f2fe', 'important');
        btnWa.style.setProperty('color', '#0f172a', 'important');
        btnWa.style.setProperty('border', '1.5px solid #93c5fd', 'important');
      }
      if (btnSms) {
        btnSms.style.setProperty('background', '#0f172a', 'important');
        btnSms.style.setProperty('color', '#ffffff', 'important');
        btnSms.style.setProperty('border', '1.5px solid #0f172a', 'important');
      }
      if (badge) {
        badge.textContent = 'TEXT SMS';
        badge.style.color = '#0284c7';
      }
    }
    updateHubPreviewText();
  }


  // -------------------------------------------------------------
  // SAVED CUSTOM MESSAGES STORAGE ENGINE (Permanent Local Storage)
  // -------------------------------------------------------------
  function getSavedCustomMessages() {
    try {
      const scoped = JSON.parse(localStorage.getItem(getScopedDiaryKey('AI_SAVED_CUSTOM_MSGS')) || '[]');
      const legacy = JSON.parse(localStorage.getItem('AI_SAVED_CUSTOM_MSGS') || '[]');
      const seen = new Set();
      const merged = [];
      const pushMsg = (m) => {
        if (!m || !m.text) return;
        const k = String(m.id || m.text);
        if (seen.has(k)) return;
        seen.add(k);
        merged.push(m);
      };
      if (Array.isArray(scoped)) scoped.forEach(pushMsg);
      if (Array.isArray(legacy)) legacy.forEach(pushMsg);
      return merged;
    } catch (_) { return []; }
  }

  function saveCurrentCustomMessage() {
    const input = document.getElementById('hubCustomMessageInput');
    const previewEl = document.getElementById('hubMessagePreviewText');
    const text = (input?.value || '').trim();
    if (!text && (!previewEl || !previewEl.value.trim())) {
      alert('कृपया पहले कोई मैसेज लिखें जिसे सुरक्षित करना चाहते हैं!');
      return;
    }
    const coreText = text || (previewEl ? previewEl.value.trim() : '');
    let list = getSavedCustomMessages();
    const firstLine = coreText.split('\n')[0].trim();
    const title = firstLine.length > 36 ? firstLine.slice(0, 35) + '…' : firstLine;
    const newId = 'msg_' + Date.now();
    const existingIdx = list.findIndex(m => m.text === coreText);
    let activeId = newId;
    if (existingIdx !== -1) {
      list[existingIdx].timestamp = new Date().toISOString();
      activeId = list[existingIdx].id;
    } else {
      list.unshift({ id: newId, title: title, text: coreText, timestamp: new Date().toISOString() });
    }
    localStorage.setItem(getScopedDiaryKey('AI_SAVED_CUSTOM_MSGS'), JSON.stringify(list));
    markMyTeamCloudDirty();
    renderSavedMessagesDropdown();
    const customBox = document.getElementById('hubCustomMsgBox');
    if (customBox) customBox.style.display = 'none';
    const mainSel = document.getElementById('hubMainSubjectSelect');
    if (mainSel) mainSel.value = 'custom_msg';
    handleMainSubjectChange('custom_msg');
    const subSel = document.getElementById('hubSubItemSelect');
    if (subSel && activeId) subSel.value = activeId;
    window.hubMessageManuallySelected = true;
    window.hubCustomMessageLocked = false;
    updateHubPreviewText();
    if (typeof showToast === 'function') showToast('💾 कस्टम मैसेज सुरक्षित हो गया और Sub-Category में जुड़ गया!', 'success');
  }

  function loadSavedCustomMessage(msgId) {
    if (!msgId) return;
    const list = getSavedCustomMessages();
    const found = list.find(m => m.id === msgId);
    if (found) {
      const input = document.getElementById('hubCustomMessageInput');
      if (input) {
        input.value = found.text;
        updateHubPreviewText();
      }
    }
  }

  function renderSavedMessagesDropdown() {
    const sel = document.getElementById('hubSavedMessagesSelect');
    if (!sel) return;
    const list = getSavedCustomMessages();
    if (list.length === 0) {
      sel.innerHTML = '<option value="">(कोई सुरक्षित मैसेज नहीं - नीचे लिखकर सेव करें)</option>';
    } else {
      sel.innerHTML = '<option value="">-- सुरक्षित मैसेज चुनें (' + list.length + ') --</option>' +
        list.map(m => `<option value="${m.id}">${m.title}</option>`).join('');
    }
  }

  // -------------------------------------------------------------
  // WRITE MESSAGE / CUSTOM MESSAGE BUILDER MODE (Only via Top Button!)
  // -------------------------------------------------------------
  function openWriteCustomMessageMode() {
    window.hubMessageManuallySelected = true;
    const mainSel = document.getElementById('hubMainSubjectSelect');
    if (mainSel) {
      mainSel.value = 'custom_msg';
      handleMainSubjectChange('custom_msg');
    }
    const customBox = document.getElementById('hubCustomMsgBox');
    if (customBox) {
      customBox.style.removeProperty('display');
      customBox.style.setProperty('display', 'block', 'important');
      customBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    renderSavedMessagesDropdown();
    const input = document.getElementById('hubCustomMessageInput');
    if (input) {
      if (!input.value.trim()) {
        const saved = getSavedCustomMessages();
        if (saved.length > 0) {
          input.value = saved[0].text;
        } else {
          input.value = 'नमस्ते {name} जी! 🙏\n\nआपके लिए विशेष जानकारी व समाधान:\n{link}\n\n— {sender_name} ({sender_mobile})';
        }
      }
      input.focus();
    }
    updateHubPreviewText();
  }

  function insertCustomMsgPlaceholder(token) {
    const input = document.getElementById('hubCustomMessageInput');
    if (!input) return;
    const start = input.selectionStart || input.value.length;
    const end = input.selectionEnd || input.value.length;
    const val = input.value;
    input.value = val.substring(0, start) + token + val.substring(end);
    input.focus();
    input.selectionStart = input.selectionEnd = start + token.length;
    updateHubPreviewText();
  }

  function handleMainSubjectChange(val) {
    window.hubMessageManuallySelected = true;
    if (val !== 'custom_msg') window.hubCustomMessageLocked = false;
    const mainSel = document.getElementById('hubMainSubjectSelect');
    if (mainSel && mainSel.value !== val) mainSel.value = val;
    const customBox = document.getElementById('hubCustomMsgBox');
    // Custom box ONLY opens when clicking top button; choosing Custom Messages shows saved list in Sub-Category!
    if (customBox) {
      customBox.style.display = 'none';
    }
    const subSelect = document.getElementById('hubSubItemSelect');
    if (!subSelect) return;

    if (val === 'custom_msg') {
      const savedList = getSavedCustomMessages();
      if (savedList.length === 0) {
        subSelect.innerHTML = '<option value="">(कोई सेव कस्टम मैसेज नहीं — ऊपर नीला बटन दबाएं)</option>';
      } else {
        subSelect.innerHTML = savedList.map((m, idx) => `
          <option value="${m.id}" ${idx === 0 ? 'selected' : ''}>${m.title}</option>
        `).join('');
        subSelect.value = savedList[0].id;
      }
    } else {
      const items = hubCatalogData[val] || [];
      subSelect.innerHTML = items.map((item, idx) => `
        <option value="${item.id}" ${idx === 0 ? 'selected' : ''}>${item.title}</option>
      `).join('');
      if (items.length > 0) subSelect.value = items[0].id;
    }
    hubCurrentQueueIndex = 0;
    hubSentCount = 0;
    lastAlignedTargetId = null;
    updateHubQueueProgressUI();
    renderDiaryFollowups();
    updateHubPreviewText();
  }

  function handleSubItemChange(val) {
    hubCurrentQueueIndex = 0;
    hubSentCount = 0;
    lastAlignedTargetId = null;
    updateHubQueueProgressUI();
    renderDiaryFollowups();
    updateHubPreviewText();
  }

  let hubAttachedImageFile = null;

  function updateHubSendButtonLabel() {
    const btnSpan = document.querySelector('#btnHubSendWa span');
    if (btnSpan) {
      btnSpan.textContent = hubAttachedImageFile ? '📤 Share (Image + Msg) & Next ➔' : 'WhatsApp & Next ➔';
    }
  }

  function handleImageAttach(input) {
    const lbl = document.getElementById('hubImageAttachedLabel');
    const previewContainer = document.getElementById('hubImagePreviewContainer');
    const previewImg = document.getElementById('hubImagePreviewImg');
    const previewTitle = document.getElementById('hubImagePreviewTitle');
    const previewSize = document.getElementById('hubImagePreviewSize');

    if (input.files && input.files[0]) {
      hubAttachedImageFile = input.files[0];
      attachedImageFileName = input.files[0].name;
      if (lbl) lbl.textContent = `✓ फ़ोटो संलग्न: ${attachedImageFileName} (Native Share सक्रिय)`;
      if (previewContainer && previewImg) {
        const reader = new FileReader();
        reader.onload = (e) => {
          previewImg.src = e.target.result;
          if (previewTitle) previewTitle.textContent = attachedImageFileName;
          if (previewSize) previewSize.textContent = `${(hubAttachedImageFile.size / 1024).toFixed(1)} KB • Native Share से इमेज + संदेश साथ जाएंगे`;
          previewContainer.style.display = 'flex';
        };
        reader.readAsDataURL(hubAttachedImageFile);
      }
      updateHubSendButtonLabel();
      updateHubPreviewText();
    } else {
      removeAttachedImage();
    }
  }

  function removeAttachedImage() {
    hubAttachedImageFile = null;
    attachedImageFileName = '';
    const fileInp = document.getElementById('hubAttachmentFileInput');
    if (fileInp) fileInp.value = '';
    const lbl = document.getElementById('hubImageAttachedLabel');
    if (lbl) lbl.textContent = '';
    const previewContainer = document.getElementById('hubImagePreviewContainer');
    if (previewContainer) previewContainer.style.display = 'none';
    updateHubSendButtonLabel();
    updateHubPreviewText();
  }

  function updateSuggestedItemImageBar(item) {
    const bar = document.getElementById('hubItemSuggestedImageBar');
    const thumb = document.getElementById('hubSuggestedItemThumb');
    const titleEl = document.getElementById('hubSuggestedItemTitle');
    if (!bar) return;
    if (item && item.image && String(item.image).trim()) {
      const rawImg = String(item.image).trim();
      const origin = (window.location && window.location.origin && !window.location.origin.startsWith('file:'))
        ? window.location.origin
        : 'https://aarogyamindia.online';
      const src = /^https?:\/\//i.test(rawImg) ? rawImg : (origin + (rawImg.startsWith('/') ? rawImg : '/' + rawImg));
      bar.dataset.imageUrl = src;
      bar.dataset.itemTitle = item.title || 'उत्पाद फ़ोटो';
      if (thumb) {
        thumb.onerror = function () {
          if (!this.dataset.fb && !rawImg.startsWith('http')) {
            this.dataset.fb = '1';
            this.src = 'https://aarogyamindia.online' + (rawImg.startsWith('/') ? rawImg : '/' + rawImg);
          } else {
            bar.style.display = 'none';
          }
        };
        thumb.src = src;
      }
      if (titleEl) titleEl.textContent = item.title || 'उत्पाद फ़ोटो';
      bar.style.display = 'flex';
    } else {
      bar.dataset.imageUrl = '';
      bar.style.display = 'none';
    }
  }

  async function attachSuggestedItemImage() {
    const bar = document.getElementById('hubItemSuggestedImageBar');
    const imgUrl = bar ? bar.dataset.imageUrl : '';
    const itemTitle = bar ? (bar.dataset.itemTitle || 'aarogyam-product') : 'aarogyam-product';
    if (!imgUrl) return;
    try {
      const res = await fetch(imgUrl, { mode: 'cors' });
      if (!res.ok) throw new Error('Image fetch failed');
      const blob = await res.blob();
      const ext = (blob.type && blob.type.includes('png')) ? 'png' : ((blob.type && blob.type.includes('jpeg')) ? 'jpg' : 'webp');
      const safeName = itemTitle.replace(/[^a-zA-Z0-9\u0900-\u097f_-]+/g, '_').slice(0, 32) || 'product';
      const file = new File([blob], `${safeName}.${ext}`, { type: blob.type || 'image/webp' });
      hubAttachedImageFile = file;
      attachedImageFileName = file.name;
      const lbl = document.getElementById('hubImageAttachedLabel');
      const previewContainer = document.getElementById('hubImagePreviewContainer');
      const previewImg = document.getElementById('hubImagePreviewImg');
      const previewTitle = document.getElementById('hubImagePreviewTitle');
      const previewSize = document.getElementById('hubImagePreviewSize');
      if (lbl) lbl.textContent = `✓ फ़ोटो संलग्न: ${itemTitle} (Native Share सक्रिय)`;
      if (previewContainer && previewImg) {
        previewImg.src = URL.createObjectURL(blob);
        if (previewTitle) previewTitle.textContent = itemTitle;
        if (previewSize) previewSize.textContent = `${(file.size / 1024).toFixed(1)} KB • उत्पाद फ़ोटो + संदेश साथ जाएंगे`;
        previewContainer.style.display = 'flex';
      }
      updateHubSendButtonLabel();
      updateHubPreviewText();
      if (typeof showToast === 'function') showToast('🖼️ उत्पाद फ़ोटो संदेश के साथ अटैच हो गई!', 'success');
    } catch (err) {
      if (typeof showToast === 'function') showToast('ℹ️ सीधे फ़ोटो अटैच नहीं हो सकी — कृपया "गैलरी से चुनें" का उपयोग करें।', 'info');
    }
  }

  function normalizeNeedKey(need) {
    if (!need) return 'health_wellness';
    const n = String(need).toLowerCase().trim();
    if (hubCatalogData[n]) return n;
    if (n.includes('स्वास्थ्य') || n.includes('पोषण') || n.includes('naturamore') || n.includes('नेचुरामोर') || n.includes('रोग') || n.includes('health')) return 'health_wellness';
    if (n.includes('सौंदर्य') || n.includes('स्किन') || n.includes('beauty') || n.includes('herbs')) return 'beauty_care';
    if (n.includes('पशु') || n.includes('दूध') || n.includes('cfc') || n.includes('डेयरी') || n.includes('फैट')) return 'pashupalan';
    if (n.includes('कृषि') || n.includes('फसल') || n.includes('biofit') || n.includes('stimrich') || n.includes('शेतकरी')) return 'crop_doctor';
    if (n.includes('होम') || n.includes('clean')) return 'home_care';
    if (n.includes('बिज़नेस') || n.includes('बिजनेस') || n.includes('टीम') || n.includes('business') || n.includes('plan') || n.includes('netsurf')) return 'netsurf_promo';
    if (n.includes('वीडियो') || n.includes('tube')) return 'tube_videos';
    if (n.includes('बुक') || n.includes('guide')) return 'ebooks_guides';
    if (n.includes('सुविचार') || n.includes('प्रेरणा')) return 'suvichar';
    return 'crop_doctor';
  }

  function resumeHubQueue() {
    hubCurrentQueueIndex = 0;
    lastAlignedTargetId = null;
    const btnC = document.getElementById('btnFuQueueContinue');
    const btnS = document.getElementById('btnFuQueueStartOver');
    if (btnC) {
      btnC.classList.add('is-active');
      btnC.style.background = '#0f172a';
      btnC.style.color = '#ffffff';
      btnC.style.borderColor = '#0f172a';
    }
    if (btnS) {
      btnS.classList.remove('is-active');
      btnS.style.background = '#e0f2fe';
      btnS.style.color = '#0f172a';
      btnS.style.borderColor = '#93c5fd';
    }
    updateHubQueueProgressUI();
    renderDiaryFollowups();
    if (typeof showToast === 'function') {
      const stats = getHubQueueWithSentStats();
      showToast(`Continue active: ${stats.unsentQueue.length} unsent remaining`, 'info');
    }
  }

  function resetHubQueue(clearSelection = false, clear24hForMsg = false) {
    hubCurrentQueueIndex = 0;
    hubSentCount = 0;
    lastAlignedTargetId = null;
    if (clear24hForMsg) {
      clearFollowupMessageSentHistory(getActiveFollowupMessageKey());
    }
    if (clearSelection) {
      window.hubCustomMessageLocked = false;
      window.hubMessageManuallySelected = false;
      selectedContactIds.clear();
      const checkboxes = document.querySelectorAll('.diary-contact-checkbox');
      checkboxes.forEach(cb => { cb.checked = false; });
      const selectAllCb = document.getElementById('selectAllFollowupCheckbox');
      if (selectAllCb) selectAllCb.checked = false;
      updateQueueBadge();
    }
    const btnC = document.getElementById('btnFuQueueContinue');
    const btnS = document.getElementById('btnFuQueueStartOver');
    if (btnC && btnS) {
      btnC.classList.add('is-active');
      btnS.classList.remove('is-active');
    }
    updateHubQueueProgressUI();
    renderDiaryFollowups();
    if (typeof showToast === 'function') {
      showToast(clearSelection ? 'All selections cleared.' : 'Start Over: list reset to #1!', 'info');
    }
  }

  function getHubQueueWithSentStats() {
    let baseEntries = [];
    if (followupSourceMode === 'network') {
      baseEntries = getFilteredNetworkFollowupEntries();
    } else {
      // STRICT: Only follow-up on pure Consumer/Survey contacts (+ cross_line_locked Side Diary); promoted Team lives strictly in Network mode!
      const qHiddenSet = getHiddenMobilesSet();
      const qNetMobSet = new Set(
        ((window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getAllLoadedNetworkNodes === 'function')
          ? window.AarogyamTeamNetwork.getAllLoadedNetworkNodes()
          : []).map(n => sanitize10DigitMobile(n.member_mobile)).filter(m => m.length === 10)
      );
      const diaryOnly = getLocalDiaryEntries().filter(e => {
        const m = sanitize10DigitMobile(e.mobile || '');
        if (qHiddenSet.has(m) || qHiddenSet.has(e.id)) return false;
        if (e.cross_line_locked === true && !(m.length === 10 && qNetMobSet.has(m))) return true;
        if (e.is_network_member || e.is_side_diary || e.promoted_to_team || e.type === 'team' || (m.length === 10 && qNetMobSet.has(m))) return false;
        return true;
      });
      baseEntries = filterFollowupEntries(diaryOnly);
    }
    if (selectedContactIds.size > 0) {
      baseEntries = baseEntries.filter(e => selectedContactIds.has(e.id));
    }
    const msgKey = getActiveFollowupMessageKey();
    const unsentQueue = [];
    let sentInScopeCount = 0;
    baseEntries.forEach(e => {
      if (isMessageSentWithin24h(e.mobile, msgKey) > 0) sentInScopeCount++;
      else unsentQueue.push(e);
    });
    return { msgKey, totalInScope: baseEntries.length, sentInScopeCount, unsentQueue };
  }

  function getHubQueueList() {
    return getHubQueueWithSentStats().unsentQueue;
  }

  let lastAlignedTargetId = null;

  function updateHubQueueProgressUI() {
    const stats = getHubQueueWithSentStats();
    const list = stats.unsentQueue;
    const total = list.length;
    const sent24h = stats.sentInScopeCount;
    const overallTotal = stats.totalInScope;
    if (hubCurrentQueueIndex >= total && total > 0) hubCurrentQueueIndex = 0;

    const progressEl = document.getElementById('hubQueueProgressText');
    const sentEl = document.getElementById('hubQueueSentCount');
    const remEl = document.getElementById('hubQueueRemainingCount');
    const badge24El = document.getElementById('fuSent24hCountBadge');
    const nameEl = document.getElementById('hubTargetName');
    const mobEl = document.getElementById('hubTargetMobile');
    const subjEl = document.getElementById('hubTargetSubject');

    const remainingCount = total > 0 ? Math.max(0, total - hubCurrentQueueIndex) : 0;
    const doneOrSent = sent24h;
    const currentPos = total > 0 ? (sent24h + hubCurrentQueueIndex + 1) : overallTotal;
    const pct = overallTotal > 0 ? Math.round((doneOrSent / overallTotal) * 100) : 0;
    if (progressEl) progressEl.textContent = `${overallTotal > 0 ? currentPos : 0} / ${overallTotal} (${pct}%)`;
    if (sentEl) sentEl.textContent = doneOrSent;
    if (remEl) remEl.textContent = remainingCount;
    if (badge24El) badge24El.textContent = `Sent 24h: ${sent24h}`;

    if (overallTotal === 0) {
      if (nameEl) nameEl.textContent = 'No contact in this filter';
      if (mobEl) mobEl.textContent = '';
      if (subjEl) subjEl.textContent = 'Empty list';
      lastAlignedTargetId = null;
      updateHubPreviewText();
      return;
    }

    if (total === 0) {
      if (nameEl) nameEl.textContent = `All ${overallTotal} contacts sent (24h)`;
      if (mobEl) mobEl.textContent = 'Click Start Over to send again';
      if (subjEl) subjEl.textContent = '24h Complete';
      lastAlignedTargetId = null;
      updateHubPreviewText();
      return;
    }

    const target = list[hubCurrentQueueIndex];
    const tgtLabel = (followupSourceMode === 'network' && target.cid) ? `${target.name || target.mobile} (${target.cid})` : (target.name || target.mobile || 'Member');
    if (nameEl) nameEl.textContent = tgtLabel;
    if (mobEl) mobEl.textContent = `+91 ${target.mobile}`;
    if (subjEl) subjEl.textContent = (followupSourceMode === 'network')
      ? `Target Rs.${(Number(target.target_amount) || 0).toLocaleString('en-IN')} | Retail Rs.${(Number(target.retail_achieved > 0 ? target.retail_achieved : target.prev_retail_achieved) || 0).toLocaleString('en-IN')}`
      : (target.sub_item_title || target.need || 'General Followup');

    // Queue Message Retention Rule:
    // Once a message/template is selected or prepared for the queue, KEEP IT LOCKED for the entire queue!
    // Do NOT reset to target.need during queue execution so the chosen message goes to everyone until queue is empty!
    if (lastAlignedTargetId !== target.id) {
      lastAlignedTargetId = target.id;
      // Only set initial subject if this is the very first contact of a fresh queue
      if (hubCurrentQueueIndex === 0 && !window.hubMessageManuallySelected) {
        const targetNeedKey = normalizeNeedKey(target.need);
        const mainSel = document.getElementById('hubMainSubjectSelect');
        if (mainSel) {
          mainSel.value = targetNeedKey;
          handleMainSubjectChange(targetNeedKey);
        }
      }
    }

    updateHubPreviewText();
  }

  function updateHubPreviewText() {
    const list = getHubQueueList();
    const target = list[hubCurrentQueueIndex] || { name: 'साथी', mobile: '9XXXXXXXXX', due_amount: 0 };
    const mainSubj = document.getElementById('hubMainSubjectSelect')?.value || 'crop_doctor';
    const subItemId = document.getElementById('hubSubItemSelect')?.value;
    const previewEl = document.getElementById('hubMessagePreviewText');
    if (!previewEl) return;

    const sName = getUserDisplayName();
    const sMob = getUserMobile();
    const shareId = getAppUserShareId();

    // Individualized Network Closing Income Congratulations Mode
    if (followupSourceMode === 'network' && networkFollowupMsgMode === 'payout') {
      previewEl.value = buildNetworkPayoutCongratsMsg(target, sName, sMob);
      return;
    }

    // Individualized Network Zero-Target / Set-Target Motivational Mode
    if (followupSourceMode === 'network' && networkFollowupMsgMode === 'zero_target') {
      previewEl.value = buildNetworkZeroTargetMsg(target, sName, sMob);
      return;
    }

    // Individualized Network Target Reminder Mode
    if (followupSourceMode === 'network' && networkFollowupMsgMode === 'reminder') {
      const tgt = Number(target.target_amount) || 0;
      const ach = Number(target.achieved_amount) || 0;
      const rem = Math.max(0, tgt - ach);
      const cidLbl = target.cid ? ` (${target.cid})` : '';
      const legLbl = target.root_side === 'team_2' ? 'Team 2 (Weaker)' : 'Team 1 (Power)';
      const pwrAvail = Math.max(0, Number(target.total_power_available) || ((Number(target.power_cf) || 0) + (Number(target.team1_achieved) || 0)));
      const powerHookLine = pwrAvail > 0
        ? `\n🔥 *पावर टीम अवसर:* आपकी Power टीम में *₹${pwrAvail.toLocaleString('hi-IN')}* बिज़नेस है — इसको लैप्स (Lapse) न होने दें, Working टीम में मैच कर इसका पूरा कमीशन लें!`
        : `\n💪 *पावर टीम बिज़नेस:* *₹0* (Team 1 व Team 2 दोनों में गति बढ़ाकर बड़ा साइकिल पेआउट पाएँ!)`;
      const statusLine = tgt <= 0
        ? `🔴 *टारगेट सेट बाकी:* आपका इस साइकिल का टारगेट अभी सेट नहीं है — कृपया *My Team Dairy* में टारगेट सेट करें!`
        : rem > 0
          ? `• 🎯 टारगेट: *₹${tgt.toLocaleString('hi-IN')}*\n• 🏆 अचीव: *₹${ach.toLocaleString('hi-IN')}*\n• ⏳ बाकी लक्ष्य: *₹${rem.toLocaleString('hi-IN')}*`
          : `🎉 बधाई हो! आपका टारगेट *₹${tgt.toLocaleString('hi-IN')}* पूरा हो चुका है (अचीव: ₹${ach.toLocaleString('hi-IN')})!`;
      const graceLine = getCycleGracePeriodInfo().line;
      const tMob = sanitize10DigitMobile(target.mobile || '');
      const tCid = String(target.cid || '').trim().toUpperCase();
      const treeLink = (tMob.length === 10 && tCid)
        ? `https://aarogyamindia.online/pages/myteam-dairy.html?go=${encodeURIComponent(tCid)}.${tMob.slice(-4)}`
        : `https://aarogyamindia.online/pages/myteam-dairy.html?share_id=${encodeURIComponent(shareId || '')}`;
      previewEl.value = `🙏 *नमस्ते ${target.name || 'लीडर'} जी${cidLbl}!*\n\n📊 *आपका लाइव नेटसर्फ टीम अपडेट (${legLbl}):*\n${statusLine}${powerHookLine}${graceLine}\n\n👉 *अपना Binary Tree व टारगेट देखें:*\n${treeLink}\n\n— *${sName || 'आरोग्यम लीडर'}* (${sMob || ''})`;
      return;
    }
    const items = hubCatalogData[mainSubj] || [];
    const item = items.find(i => i.id === subItemId) || items[0] || {};
    updateSuggestedItemImageBar(item);
    const baseItemUrl = item.link || 'https://aarogyamindia.online';
    const linkSep = baseItemUrl.includes('?') ? '&' : '?';
    const prodLink = baseItemUrl + linkSep + 'share_id=' + encodeURIComponent(shareId);

    // Custom Message Mode: only when 'custom_msg' selected (uses chosen saved message from #hubSubItemSelect or active editor)
    const customBox = document.getElementById('hubCustomMsgBox');
    const isCustomBoxOpen = customBox && customBox.style.display && customBox.style.display !== 'none';
    const customInput = document.getElementById('hubCustomMessageInput');
    const customInputVal = customInput ? customInput.value.trim() : '';

    let msg = '';
    if (mainSubj === 'custom_msg' || isCustomBoxOpen || window.hubCustomMessageLocked) {
      const savedMsgs = getSavedCustomMessages();
      const matchedSaved = savedMsgs.find(m => m.id === subItemId) || savedMsgs[0] || null;
      const defaultHomeLink = 'https://aarogyamindia.online/?share_id=' + encodeURIComponent(shareId);
      const linkInputVal = (document.getElementById('hubCustomMsgLinkInput')?.value || '').trim();
      const finalLink = linkInputVal || defaultHomeLink;
      const senderLine = sMob ? `— ${sName || 'आरोग्यम साथी'} (${sMob})` : `— ${sName || 'आरोग्यम साथी'}`;
      const coreText = (isCustomBoxOpen && customInputVal)
        ? customInputVal
        : (matchedSaved && matchedSaved.text ? matchedSaved.text : (customInputVal || 'आपकी फसल की सुरक्षा, अधिक फुटाव और पैदावार बढ़ाने हेतु प्रमाणित जैविक समाधान:'));

      const tgtNum = Number(target.target_amount) || 0;
      const achNum = Number(target.achieved_amount) || 0;
      const remNum = Math.max(0, tgtNum - achNum);
      const lastRemTxt = (Array.isArray(target.activity_log) && target.activity_log[0]?.remark) ? String(target.activity_log[0].remark) : '';
      const customPowerAmt = Math.max(0, Number(target.total_power_available) || ((Number(target.power_cf) || 0) + (Number(target.team1_achieved) || 0)));
      const customPowerPart = target.type === 'team' ? ` | 💪 पावर बिज़नेस: ₹${customPowerAmt.toLocaleString('hi-IN')}` : '';
      const roleSummary = (tgtNum > 0 || target.type === 'team')
        ? (target.type === 'team'
          ? `\n🎯 आपका टीम टारगेट: ₹${tgtNum.toLocaleString('hi-IN')} | अचीव: ₹${achNum.toLocaleString('hi-IN')} | बाकी: ₹${remNum.toLocaleString('hi-IN')}${customPowerPart}`
          : `\n🛍️ आपका रीटेल लक्ष्य: ₹${tgtNum.toLocaleString('hi-IN')} | प्राप्त: ₹${achNum.toLocaleString('hi-IN')} | बाकी: ₹${remNum.toLocaleString('hi-IN')}`)
        : '';
      const remarkNote = lastRemTxt ? `\n📝 पिछली चर्चा: ${lastRemTxt}` : '';

      if (coreText.includes('{name}') || coreText.includes('{link}') || coreText.includes('{target}')) {
        // Template support with per-person individualized target/achieved/remark replacement
        msg = coreText
          .replace(/\{name\}/g, target.name || 'किसान साथी')
          .replace(/\{mobile\}/g, target.mobile || '')
          .replace(/\{target\}/g, '₹' + tgtNum.toLocaleString('hi-IN'))
          .replace(/\{achieved\}/g, '₹' + achNum.toLocaleString('hi-IN'))
          .replace(/\{remaining\}/g, '₹' + remNum.toLocaleString('hi-IN'))
          .replace(/\{remark\}/g, lastRemTxt || '')
          .replace(/\{need\}/g, target.need || '')
          .replace(/\{power\}/g, '₹' + Math.max(0, Number(target.total_power_available) || 0).toLocaleString('hi-IN'))
          .replace(/\{link\}/g, finalLink)
          .replace(/\{sender_name\}/g, sName || 'आरोग्यम साथी')
          .replace(/\{sender_mobile\}/g, sMob || '');
      } else {
        // Clean individualized format: different greeting, target/retail status & remark per user
        msg = `नमस्ते ${target.name || 'किसान साथी'} जी! 🙏\n${coreText}${roleSummary}${remarkNote}\n\n${finalLink}\n\n${senderLine}`;
      }
    } else if (mainSubj === 'company_plan' || mainSubj === 'business_plan') {
      if (subItemId === 'cp_appeal') {
        msg = '💼 *नमस्ते ' + target.name + ' जी!* 🙏\n\n' +
          'क्या आप अपने वर्तमान काम या नौकरी के साथ पार्ट-टाइम में एक प्रतिष्ठित, 100% प्रोडक्ट-बेस्ड और जीरो-लायबिलिटी डायरेक्ट सेलिंग बिज़नेस शुरू करके सुरक्षित अतिरिक्त आमदनी कमाना चाहते हैं?\n\n' +
          '✨ *मुख्य विशेषताएं:*\n' +
          '• कोई भारी निवेश नहीं, कोई रिस्क नहीं।\n' +
          '• प्रमाणित जैविक कृषि, प्राकृतिक पोषण व आयुर्वेदिक उत्पाद।\n' +
          '• साप्ताहिक व मासिक ट्रांसपेरेंट क्लोजिंग व सीधे बैंक भुगतान।\n' +
          '• संपूर्ण डिजिटल सपोर्ट व सिस्टम ट्रेनिंग।\n\n' +
          '👉 *कंपनी बिज़नेस प्लान व संपूर्ण विवरण देखने के लिए नीचे दिए गए लिंक पर क्लिक करें:*\n' +
          prodLink + '\n\n' +
          'आइए साथ मिलकर एक सफल और सुरक्षित भविष्य बनाएं! 🤝\n— *' + sName + '* (' + sMob + ')';
      } else if (subItemId === 'cp_pathfinder') {
        msg = '🎉 *नमस्ते ' + target.name + ' जी!* 🙏\n\n' +
          'कंपनी का नया *Q3 पाथफ़ाइंडर 2026-27 प्रमोशनल प्लान* लॉन्च हो चुका है!\n\n' +
          '🏆 *मुख्य आकर्षण:*\n' +
          '• टीमफेस्ट क्लब व शानदार क्लब सक्षम / अस्मिता रिवार्ड्स।\n' +
          '• रॉकस्टार ऑफर व अतिरिक्त इंसेंटिव बोनस।\n' +
          '• टीम ग्रोथ के साथ 8-लेवल इनकम प्रमोशन।\n\n' +
          '👉 *पाथफ़ाइंडर प्लान का संपूर्ण विवरण नीचे लिंक पर देखें:*\n' +
          prodLink + '\n\n' +
          'अपनी सफलता की राह तय करें! 🚀 — *' + sName + '* (' + sMob + ')';
      } else {
        msg = '📦 *नमस्ते ' + target.name + ' जी!* 🙏\n\n' +
          'आपकी सेवा में प्रस्तुत है 100% प्राकृतिक व परिणामकारक जैविक उत्पादों का मुख्य कैटलॉग:\n\n' +
          '🌿 *श्रेणियां:* जैविक फसल सुरक्षा (Biofit), संपूर्ण पोषण (Naturamore), हर्ब्स एंड मोर व पशु पोषण (CFC Plus)।\n\n' +
          '👉 *सभी उत्पादों की जानकारी, लाभ व ऑर्डर करने हेतु नीचे लिंक देखें:*\n' +
          prodLink + '\n\n' +
          'सुरक्षित रहें, समृद्ध बनें! 🌾 — *' + sName + '* (' + sMob + ')';
      }
    } else {
      if (currentAutomationMode === 'sms') {
        // Short 160-char SMS
        if (mainSubj === 'beauty_care') {
          msg = 'नमस्ते ' + target.name + ' जी! प्राकृतिक सौंदर्य व स्किनकेयर समाधान देखें: ' + prodLink + ' - ' + sName;
        } else if (mainSubj === 'health_wellness') {
          msg = 'नमस्ते ' + target.name + ' जी! स्वास्थ्य, जोड़ दर्द व पोषण समाधान देखें: ' + prodLink + ' - ' + sName;
        } else if (mainSubj === 'pashupalan') {
          msg = 'नमस्ते ' + target.name + ' जी! गाय-भैंस दूध व फैट वृद्धि समाधान: ' + prodLink + ' - ' + sName;
        } else {
          msg = 'नमस्ते ' + target.name + ' जी! आरोग्यम बहीखाता व कृषि समाधान देखें: ' + prodLink + ' - ' + sName;
        }
      } else {
        // Culturally Tailored WhatsApp Messages (Link ALWAYS near Top + <= 680 chars Status-safe)
        if (mainSubj === 'beauty_care') {
          msg = '🌸 *नमस्ते ' + target.name + ' जी!* 🙏\n' +
            '👉 *' + (item.title || 'हर्ब्स & मोर पर्सनल केयर') + '*\n' +
            '🔗 ' + prodLink + '\n\n' +
            '✨ *फायदे:* ' + (item.benefit || 'त्वचा और बालों को दे 100% प्राकृतिक निखार।') + '\n' +
            '💖 — *' + sName + '* (' + sMob + ')';
        } else if (mainSubj === 'health_wellness') {
          msg = '🩺 *नमस्ते ' + target.name + ' जी!* 🙏\n' +
            '👉 *' + (item.title || 'नेचुरामोर हेल्थ केयर') + '*\n' +
            '🔗 ' + prodLink + '\n\n' +
            '🌿 *मुख्य लाभ:* ' + (item.benefit || 'रोगों से बचाव, संपूर्ण पोषण व प्राकृतिक राहत।') + '\n' +
            '🌿 — *' + sName + '* (' + sMob + ')';
        } else if (mainSubj === 'pashupalan') {
          msg = '🐄 *राम राम ' + target.name + ' जी!* 🙏\n' +
            '👉 *' + (item.title || 'Pet-Vet CFC Plus') + '*\n' +
            '🔗 ' + prodLink + '\n\n' +
            '🥛 *फायदा:* ' + (item.benefit || 'दूध में बढ़ोत्तरी, फैट वृद्धि और पशु की तंदुरुस्ती।') + '\n' +
            '🥛 — *' + sName + '* (' + sMob + ')';
        } else if (mainSubj === 'crop_doctor') {
          msg = '🌾 *राम राम ' + target.name + ' जी!* 🙏\n' +
            '👉 *' + (item.title || 'बायोफिट जैविक उत्पाद') + '*\n' +
            '🔗 ' + prodLink + '\n\n' +
            '🌱 *फायदा:* ' + (item.benefit || 'लागत कम करे और पैदावार में 25-40% बढ़ोत्तरी दे।') + '\n' +
            '🌾 — *' + sName + '* (' + sMob + ')';
        } else if (mainSubj === 'home_care') {
          msg = '🏡 *नमस्ते ' + target.name + ' जी!* 🙏\n' +
            '👉 *' + (item.title || 'Clean & More Home Care') + '*\n' +
            '🔗 ' + prodLink + '\n\n' +
            '✨ *मुख्य लाभ:* ' + (item.benefit || 'सुरक्षित, खुशबूदार और प्रभावी घरेलू सफाई उत्पाद।') + '\n' +
            '🌿 — *' + sName + '* (' + sMob + ')';
        } else if (mainSubj === 'health_promo') {
          msg = '🩺 *नमस्ते ' + target.name + ' जी!* 🙏\n' +
            '👉 *' + (item.title || 'आरोग्यम स्वास्थ्य समाधान') + '*\n' +
            '🔗 ' + prodLink + '\n\n' +
            '🌿 *खास जानकारी:* ' + (item.benefit || 'प्राकृतिक व आयुर्वेदिक पोषण द्वारा रोग-मुक्त जीवनशैली।') + '\n' +
            '💚 — *' + sName + '* (' + sMob + ')';
        } else if (mainSubj === 'agri_promo') {
          msg = '🌾 *राम राम ' + target.name + ' जी!* 🙏\n' +
            '👉 *' + (item.title || 'उन्नत कृषि हब') + '*\n' +
            '🔗 ' + prodLink + '\n\n' +
            '🌱 *किसान लाभ:* ' + (item.benefit || 'फसल सुरक्षा, फुटाव व अधिक उत्पादन की वैज्ञानिक विधि।') + '\n' +
            '🌾 — *' + sName + '* (' + sMob + ')';
        } else if (mainSubj === 'pashu_promo') {
          msg = '🥛 *राम राम ' + target.name + ' जी!* 🙏\n' +
            '👉 *' + (item.title || 'उन्नत पशुपालन हब') + '*\n' +
            '🔗 ' + prodLink + '\n\n' +
            '🐄 *विशेष लाभ:* ' + (item.benefit || 'दूध-फैट वृद्धि, पशु स्वास्थ्य व मुनाफ़े की संपूर्ण जानकारी।') + '\n' +
            '🥛 — *' + sName + '* (' + sMob + ')';
        } else if (mainSubj === 'netsurf_promo') {
          msg = '🚀 *नमस्ते ' + target.name + ' जी!* 🙏\n' +
            '👉 *' + (item.title || 'नेटसर्फ डिजिटल अवसर') + '*\n' +
            '🔗 ' + prodLink + '\n\n' +
            '💼 *मुख्य आकर्षण:* ' + (item.benefit || '100% प्रोडक्ट-आधारित बिज़नेस, बिना रिस्क व पूरा डिजिटल सपोर्ट।') + '\n' +
            '🤝 — *' + sName + '* (' + sMob + ')';
        } else if (mainSubj === 'tube_videos') {
          msg = '🎥 *नमस्ते ' + target.name + ' जी!* 🙏\n' +
            '👉 *' + (item.fullTitle || item.title || 'सफल किसान वीडियो') + '*\n' +
            '🔗 ' + (item.link || prodLink) + '\n\n' +
            '✨ *मुख्य आकर्षण:* ' + (item.benefit || 'किसानों व ग्राहकों के वास्तविक परिणाम।') + '\n' +
            '— *' + sName + '* (' + sMob + ')';
        } else if (mainSubj === 'web_pages') {
          msg = '🌐 *नमस्ते ' + target.name + ' जी!* 🙏\n' +
            '👉 *' + (item.title || 'आरोग्यम वेब पोर्टल') + '*\n' +
            '🔗 ' + prodLink + '\n\n' +
            '✨ *सुविधा:* ' + (item.benefit || '100% मुफ़्त व उपयोगी डिजिटल सेवा।') + '\n' +
            '🌿 — *' + sName + '* (' + sMob + ')';
        } else if (mainSubj === 'id_activation') {
          msg = '⚡ *नमस्ते ' + (target.name || 'साथी') + ' जी!* 🙏\n' +
            '👉 *' + (item.title || 'अपनी आरोग्यम ID अभी Active करें') + '*\n' +
            '🔗 ' + prodLink + '\n\n' +
            '👑 *खास लाभ:* ' + (item.benefit || 'मात्र ₹99 की 1 ई-बुक (या 2nd बुक) लेकर अपनी ID लाइफटाइम Active करें — Share ID रेफ़रल अनलॉक, 10% वॉलेट बचत व रोज़ 100 लीड सर्च चालू करें!') + '\n' +
            '🤝 — *' + sName + '* (' + sMob + ')';
        } else if (mainSubj === 'ebooks_guides') {
          msg = '📚 *नमस्ते ' + target.name + ' जी!* 🙏\n' +
            '👉 *' + (item.title || 'डिजिटल ई-बुक गाइड') + '*\n' +
            '🔗 ' + prodLink + '\n\n' +
            '✨ *मुख्य लाभ:* ' + (item.benefit || 'विस्तृत जानकारी व व्यावहारिक समाधान।') + '\n' +
            '📖 — *' + sName + '* (' + sMob + ')';
        } else if (mainSubj === 'suvichar') {
          const greetingHeader = '🙏 *नमस्ते ' + (target.name || 'साथी') + ' जी!*\n';
          if (item.hook || item.shayari) {
            msg = greetingHeader +
              (item.title ? '*' + item.title + '*\n' : '') +
              '🔗 ' + prodLink + '\n\n' +
              (item.hook ? item.hook + '\n\n' : '') +
              (item.shayari ? '✨ _"' + item.shayari + '"_\n\n' : '') +
              '— *' + sName + '* (' + sMob + ')';
          } else {
            msg = greetingHeader +
              '🔗 ' + prodLink + '\n\n' +
              (item.text || 'आरोग्यम भारत में आपका स्वागत है!') + '\n\n— *' + sName + '* (' + sMob + ')';
          }
        } else {
          msg = '🙏 *नमस्ते ' + (target.name || 'साथी') + ' जी!*\n' +
            '🔗 ' + prodLink + '\n\n' +
            (item.text || 'आरोग्यम भारत में आपका स्वागत है!') + '\n\n— *' + sName + '* (' + sMob + ')';
        }
      }
    }

    if (hubAttachedImageFile) {
      msg = stripPersonalGreetingForImageShare(msg, target);
    }
    if (currentAutomationMode === 'whatsapp' && msg.length > 680) {
      let cut = msg.slice(0, 678);
      const lastBr = Math.max(cut.lastIndexOf('\n'), cut.lastIndexOf('।'), cut.lastIndexOf(' '));
      if (lastBr > 420) cut = cut.slice(0, lastBr).trim();
      msg = cut + '…';
    }
    previewEl.value = msg;
  }

  function stripPersonalGreetingForImageShare(msg, target) {
    let clean = String(msg || '');
    if (target && target.name) {
      const escaped = String(target.name).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (escaped) {
        clean = clean.replace(new RegExp(`\\s*${escaped}\\s*`, 'g'), ' ');
      }
    }
    return clean.replace(/नमस्ते\s+जी/g, 'नमस्ते जी').replace(/राम राम\s+जी/g, 'राम राम जी').trim();
  }

  function sendAndNext(forcedMode) {
    if (typeof window.isUserLoggedIn === 'function' && !window.isUserLoggedIn()) {
      if (typeof window.openGuestLoginModal === 'function') {
        window.openGuestLoginModal(() => sendAndNext(forcedMode), { title: 'संदेश भेजने हेतु लॉगिन करें' });
      }
      return;
    }
    const statsNow = getHubQueueWithSentStats();
    const list = statsNow.unsentQueue;
    if (list.length === 0 || hubCurrentQueueIndex >= list.length) {
      if (confirm('🎉 बधाई! चुने हुए सभी लोगों को यह संदेश (24 घंटे में) भेजा जा चुका है।\n\nक्या आप इस संदेश की लिस्ट रीसेट करके दोबारा भेजना चाहते हैं?')) {
        resetHubQueue(false, true);
      }
      return;
    }

    const mode = forcedMode || currentAutomationMode;
    const target = list[hubCurrentQueueIndex];
    const msgKey = statsNow.msgKey;
    const msg = document.getElementById('hubMessagePreviewText')?.value || '';

    const markSentAndAdvance = () => {
      recordFollowupMessageSent(target.mobile, msgKey);
      hubSentCount++;
      const nextListLen = getHubQueueList().length;
      if (hubCurrentQueueIndex >= nextListLen) hubCurrentQueueIndex = 0;
      updateHubQueueProgressUI();
      renderDiaryFollowups();
      renderTodoPlanner();
    };

    if (mode === 'whatsapp') {
      if (hubAttachedImageFile) {
        const shareMsg = stripPersonalGreetingForImageShare(msg, target);
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [hubAttachedImageFile] })) {
          navigator.share({
            files: [hubAttachedImageFile],
            title: 'Aarogyam India',
            text: shareMsg
          }).then(() => {
            incrementTodayActionCount('wa');
            markSentAndAdvance();
          }).catch((err) => {
            if (err && err.name === 'AbortError') return;
            if (typeof showToast === 'function') {
              showToast('💬 Native Share उपलब्ध नहीं, WhatsApp खुल रहा है।', 'info');
            }
            window.open(`https://api.whatsapp.com/send?phone=91${target.mobile}&text=${encodeURIComponent(msg)}`, '_blank');
            incrementTodayActionCount('wa');
            markSentAndAdvance();
          });
          return;
        }
        if (typeof showToast === 'function') {
          showToast('ℹ️ इस डिवाइस पर सीधे फ़ोटो शेयर सपोर्ट नहीं है — WhatsApp में (+) से फ़ोटो चुनें।', 'info');
        }
      }
      window.open(`https://api.whatsapp.com/send?phone=91${target.mobile}&text=${encodeURIComponent(msg)}`, '_blank');
      incrementTodayActionCount('wa');
    } else {
      window.location.href = `sms:${target.mobile}?body=${encodeURIComponent(msg)}`;
      incrementTodayActionCount('sms');
    }

    markSentAndAdvance();
  }

  function sendBroadcastToWhatsApp() {
    const msg = document.getElementById('hubMessagePreviewText')?.value || '';
    if (!msg) return;
    if (navigator.share) {
      navigator.share({
        title: 'Aarogyam India',
        text: msg
      }).catch(err => {
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
      });
    } else {
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
    }
  }

  function callAndRemarkActiveTarget() {
    const list = getHubQueueList();
    const target = list[hubCurrentQueueIndex];
    if (!target) return;

    // Setup Remark Modal for this contact
    const modal = document.getElementById('callRemarkModal');
    const targetNameEl = document.getElementById('callRemarkTargetName');
    const targetIdInput = document.getElementById('callRemarkContactId');
    const remarkText = document.getElementById('callRemarkText');
    const nextDate = document.getElementById('callRemarkNextDate');

    if (modal && targetIdInput) {
      const cleanMob = sanitize10DigitMobile(target.mobile || '');
      targetIdInput.value = target.id || cleanMob || '';
      targetIdInput.dataset.mobile = cleanMob;
      const subBtn = document.getElementById('callRemarkSubmitBtn');
      if (subBtn) { subBtn.disabled = false; subBtn.textContent = '✓ सुरक्षित करें'; }
      if (targetNameEl) targetNameEl.textContent = `${target.name} (📱 ${cleanMob})`;
      if (remarkText) remarkText.value = '';
      const resolvedNet = cleanMob.length === 10 ? resolveNetworkMemberByMobile(cleanMob) : null;
      const effTarget = resolvedNet || target;
      const targetAmtEl = document.getElementById('callRemarkTargetAmount');
      if (targetAmtEl) targetAmtEl.value = effTarget.target_amount > 0 ? String(effTarget.target_amount) : '';
      const achievedAmtEl = document.getElementById('callRemarkAchievedAmount');
      if (achievedAmtEl) achievedAmtEl.value = effTarget.achieved_amount > 0 ? String(effTarget.achieved_amount) : '';
      const retRow = document.getElementById('callRemarkRetailRow');
      const retTgtEl = document.getElementById('callRemarkRetailTargetAmount');
      const retAchEl = document.getElementById('callRemarkRetailAchievedAmount');
      const pwrRow = document.getElementById('callRemarkPowerRow');
      const pwrEl = document.getElementById('callRemarkPowerAmount');
      const isTeamM = Boolean(effTarget.is_network_member || effTarget.type === 'team');
      if (retRow) retRow.style.display = isTeamM ? 'grid' : 'none';
      if (retTgtEl) retTgtEl.value = (isTeamM && Number(effTarget.retail_target) > 0) ? String(effTarget.retail_target) : '';
      if (retAchEl) retAchEl.value = (isTeamM && Number(effTarget.retail_achieved) > 0) ? String(effTarget.retail_achieved) : '';
      if (pwrRow) pwrRow.style.display = isTeamM ? 'block' : 'none';
      if (pwrEl) {
        pwrEl.value = (isTeamM && Number(effTarget.power_cf) > 0) ? String(effTarget.power_cf) : '';
        pwrEl.disabled = false;
      }
      const effDates = getEffectiveTargetDates(effTarget);
      const tStartEl = document.getElementById('callRemarkTargetStartDate');
      if (tStartEl) tStartEl.value = effDates.startDate || '';
      const tEndEl = document.getElementById('callRemarkTargetEndDate');
      if (tEndEl) tEndEl.value = effDates.endDate || '';
      if (nextDate) {
        const tom = new Date();
        tom.setDate(tom.getDate() + 1);
        nextDate.value = tom.toISOString().split('T')[0];
      }
      modal.style.removeProperty('display');
      modal.style.setProperty('display', 'flex', 'important');
    }

    // Increment Call Counter
    incrementTodayActionCount('call');

    // Auto-advance Follow-up Workbench Queue to Next Contact immediately
    if (list.length > 0) {
      if (hubCurrentQueueIndex < list.length - 1) {
        hubCurrentQueueIndex++;
      } else {
        hubCurrentQueueIndex = 0;
      }
      hubSentCount++;
      updateHubQueueProgressUI();
    }

    // Trigger phone dialer
    window.location.href = `tel:${target.mobile}`;
  }

  function prevTarget() {
    if (hubCurrentQueueIndex > 0) {
      hubCurrentQueueIndex--;
      updateHubQueueProgressUI();
    } else {
      if (typeof showToast === 'function') showToast('आप सूची के पहले संपर्क पर हैं।', 'info');
    }
  }

  function skipToNextTarget() {
    const list = getHubQueueList();
    if (hubCurrentQueueIndex < list.length - 1) {
      hubCurrentQueueIndex++;
      updateHubQueueProgressUI();
    } else {
      alert('आप सूची के अंतिम संपर्क पर हैं!');
    }
  }

  function copyMessageText() {
    const previewEl = document.getElementById('hubMessagePreviewText');
    if (previewEl) {
      previewEl.select();
      navigator.clipboard.writeText(previewEl.value);
      alert('✓ संदेश कॉपी हो गया!');
    }
  }

  // =============================================================
  // MASTER SMART BUSINESS DIARY - EXTENSIONS & AUTOMATIONS
  // =============================================================

  let selectedContactIds = new Set();
  let currentFollowupDateFilter = '';
  let activeQueueList = [];
  let activeQueueIndex = 0;
  let activeQueueMode = 'whatsapp';

  // Standard Aarogyam Share ID Resolver
  function getAppUserShareId() {
    try {
      const mob = getUserMobile();
      if (mob === '7049294111') return 'AI000072';
      if (mob === '7974422572') return 'AI000004';

      if (window.getUserShareId && typeof window.getUserShareId === 'function') {
        const sid = window.getUserShareId();
        if (sid) return sid;
      }
      // Check session.js standard object
      if (window.getCurrentUser && typeof window.getCurrentUser === 'function') {
        const cu = window.getCurrentUser();
        if (cu && cu.share_id) return cu.share_id;
        if (cu && cu.mobile) return 'AI' + cu.mobile.slice(-6);
      }
      const userKeys = ['AI_PROFILE', 'AI_USER', 'UCAS_USER', 'aarogyam_user_profile', 'aarogyam_auth_user'];
      for (const k of userKeys) {
        const val = localStorage.getItem(k);
        if (val) {
          try {
            const u = JSON.parse(val);
            if (u.share_id) return u.share_id;
            if (u.mobile) {
              const cleanM = String(u.mobile).replace(/\D/g, '').slice(-10);
              return cleanM === '7974422572' ? 'AI000004' : ('AI' + cleanM.slice(-6));
            }
          } catch (_) { }
        }
      }
      if (mob && mob.length >= 6) return 'AI' + mob.slice(-6);
    } catch (_) { }
    return 'AI000004';
  }

  function getAppUserProfileId() {
    try {
      const mob = getUserMobile();
      if (mob === '7049294111') return '8be4dbb6-2078-4ddd-955c-bc2e557557c7';
      if (mob === '7974422572') return '52ef705c-bb45-4137-bee4-a3f8df73b676';

      const ADMIN_MASTER_UUID = '52ef705c-bb45-4137-bee4-a3f8df73b676';
      const isUuid = (val) => Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(val).trim()));

      const userKeys = ['AI_PROFILE', 'AI_USER', 'UCAS_USER', 'aarogyam_user_profile', 'aarogyam_auth_user'];
      for (const k of userKeys) {
        const val = localStorage.getItem(k);
        if (val) {
          try {
            const u = JSON.parse(val);
            if (u && isUuid(u.id) && String(u.id).toLowerCase() !== ADMIN_MASTER_UUID) {
              return String(u.id).trim();
            }
          } catch (_) { }
        }
      }
      const idKeys = ['profile_id', 'user_id', 'aim_user_id', 'aarogyam_profile_id'];
      for (const k of idKeys) {
        const val = localStorage.getItem(k);
        if (val && isUuid(val) && String(val).trim().toLowerCase() !== ADMIN_MASTER_UUID) {
          return String(val).trim();
        }
      }
      return '';
    } catch (_) { }
    return '';
  }

  // Accordion Step Toggler
  function toggleAccordion(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.display = (el.style.display === 'none' || !el.style.display) ? 'block' : 'none';
  }

  // Step-by-Step Hindi Audio Player
  function playStepAudio(stepNum, btnEl) {
    if (!('speechSynthesis' in window)) {
      alert('आपके ब्राउज़र में आवाज़ (Text-to-Speech) सपोर्ट नहीं है।');
      return;
    }

    // Auto open the matching accordion step so the user reads and hears simultaneously
    const accEl = document.getElementById('accStep' + stepNum);
    if (accEl && (accEl.style.display === 'none' || !accEl.style.display)) {
      accEl.style.display = 'block';
    }

    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      document.querySelectorAll('.step-audio-btn').forEach(b => {
        b.innerHTML = '<span>🔊</span> <span>ऑडियो सुनें</span>';
      });
      if (window._currentActiveStepAudio === stepNum) {
        window._currentActiveStepAudio = null;
        return;
      }
    }

    window._currentActiveStepAudio = stepNum;

    const stepScripts = {
      1: "स्टेप एक: AC रडार में मासिक व साइकिल टारगेट सेट करना। सबसे पहले 'मासिक लक्ष्य सेट करें' बटन दबाकर तारीख सीमा, मास्टर टर्नओवर लक्ष्य, रिटेल लक्ष्य, G1 व टीम लक्ष्य दर्ज करें। सेव करते ही पूरा डैशबोर्ड और क्लोजिंग टाइमर लाइव अपडेट हो जाता है।",
      2: "स्टेप दो: स्पीडोमीटर कॉकपिट और टीम प्रोग्रेस। बीच का स्पीडोमीटर आपकी कुल प्राप्ति और टर्नओवर की रफ्तार दिखाता है। शून्य से सौ प्रतिशत तक हरा ज़ोन, एक सौ एक से एक सौ बीस प्रतिशत तक सुपर अचीवर नारंगी ज़ोन और एक सौ बीस प्रतिशत के ऊपर ब्लैक डायमंड क्लब है।",
      3: "स्टेप तीन: टीम ट्री, टीम एक व टीम दो तथा डायरेक्ट G1 आवंटन। यहाँ आप अपनी पूरी डाउनलाइन का मल्टी-लेवल ट्री देख सकते हैं। हर सदस्य पर टारगेट तय करके उसे फ्रीज या कन्फर्म कर सकते हैं, ताकि ऊपर तक असली टारगेट रोल-अप जुड़ सके।",
      4: "स्टेप चार: साप्ताहिक स्लैब, कैबिनेट व टर्नओवर रिपोर्ट। AC रडार में आपको अपनी टीम के बैलेंस, पावर कैरी-फॉरवर्ड, डायरेक्ट G1 उपलब्धि और हर सदस्य की रंग-कोड प्रोग्रेस घड़ी तुरंत दिखती है।",
      5: "स्टेप पांच: My Account, रिटेल ग्राहक व सटीक फॉलो-अप सलाह। ऊपर दिए My Account बटन से अपना पूरा खाता और वॉलेट देखें, और टीम सुझाव सेक्शन से जानें कि किस टीम या किस लीडर पर आज ध्यान देना सबसे ज़्यादा ज़रूरी है।"
    };

    const textToSpeak = stepScripts[stepNum] || "आरोग्यम मेरी डायरी में आपका स्वागत है।";
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.lang = 'hi-IN';
    utterance.rate = 0.95;

    const voices = window.speechSynthesis.getVoices();
    const hiVoice = voices.find(v => v.lang && (v.lang.includes('hi') || v.lang.includes('HI')));
    if (hiVoice) utterance.voice = hiVoice;

    // Visual button state
    const allStepBtns = document.querySelectorAll('.step-audio-btn');
    allStepBtns.forEach(b => {
      b.innerHTML = '<span>🔊</span> <span>ऑडियो सुनें</span>';
    });

    const activeBtn = btnEl || event?.currentTarget || document.querySelectorAll('.step-audio-btn')[stepNum - 1];
    if (activeBtn) {
      activeBtn.innerHTML = '<span>⏸️</span> <span>रोकें</span>';
    }

    utterance.onend = function () {
      window._currentActiveStepAudio = null;
      if (activeBtn) activeBtn.innerHTML = '<span>🔊</span> <span>ऑडियो सुनें</span>';
    };

    utterance.onerror = function () {
      window._currentActiveStepAudio = null;
      if (activeBtn) activeBtn.innerHTML = '<span>🔊</span> <span>ऑडियो सुनें</span>';
    };

    window.speechSynthesis.speak(utterance);
  }

  // Checkbox Queue Toggles (Selects ALL filtered contacts across ALL pages in both Diary & Network mode)
  function toggleSelectAll(checked) {
    let allFiltered = [];
    if (followupSourceMode === 'network') {
      allFiltered = getFilteredNetworkFollowupEntries();
    } else {
      const hiddenSet = getHiddenMobilesSet();
      const netMobSet = new Set(
        ((window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getAllLoadedNetworkNodes === 'function')
          ? window.AarogyamTeamNetwork.getAllLoadedNetworkNodes()
          : []).map(n => sanitize10DigitMobile(n.member_mobile)).filter(m => m.length === 10)
      );
      allFiltered = filterFollowupEntries(
        getLocalDiaryEntries().filter(e => {
          const m = sanitize10DigitMobile(e.mobile || '');
          if (hiddenSet.has(m) || hiddenSet.has(e.id)) return false;
          if (e.cross_line_locked === true && !(m.length === 10 && netMobSet.has(m))) return true;
          if (e.is_network_member || e.is_side_diary || e.promoted_to_team || e.type === 'team' || (m.length === 10 && netMobSet.has(m))) return false;
          return true;
        })
      );
    }
    allFiltered.forEach(e => {
      if (e && e.id) {
        if (checked) selectedContactIds.add(e.id);
        else selectedContactIds.delete(e.id);
      }
    });
    const checkboxes = document.querySelectorAll('.diary-contact-checkbox');
    checkboxes.forEach(cb => {
      cb.checked = checked;
    });
    hubCurrentQueueIndex = 0;
    hubSentCount = 0;
    lastAlignedTargetId = null;
    updateQueueBadge();
    updateHubQueueProgressUI();
  }

  function toggleContactSelect(id, checked) {
    if (!id) return;
    if (checked) selectedContactIds.add(id);
    else selectedContactIds.delete(id);
    hubCurrentQueueIndex = 0;
    hubSentCount = 0;
    lastAlignedTargetId = null;
    updateQueueBadge();
    updateHubQueueProgressUI();
  }

  function updateQueueBadge() {
    const badge = document.getElementById('selectedQueueCountBadge');
    if (badge) {
      badge.textContent = `${selectedContactIds.size} चुने गए`;
    }
  }

  // Date Filter
  function handleDateFilter(dateStr) {
    currentFollowupDateFilter = (dateStr || '').trim();
    renderDiaryFollowups();
  }

  // Queue Runner
  function startQueue(mode) {
    activeQueueMode = mode;
    let entries = getLocalDiaryEntries();

    // If specific contacts are selected via checkboxes, run queue on them
    if (selectedContactIds.size > 0) {
      activeQueueList = entries.filter(e => selectedContactIds.has(e.id));
    } else {
      // Otherwise run queue on currently filtered list
      activeQueueList = entries.filter(e => {
        if (currentFollowupFilter === 'customer' && e.type !== 'customer') return false;
        if (currentFollowupFilter === 'prospect' && (e.type !== 'team' || e.team_status !== 'prospect')) return false;
        if (currentFollowupFilter === 'joined' && (e.type !== 'team' || e.team_status !== 'joined')) return false;
        if (currentFollowupFilter === 'active' && (e.type !== 'team' || e.team_status !== 'active')) return false;
        if (currentFollowupFilter === 'core' && (e.type !== 'team' || e.team_status !== 'core')) return false;
        if (currentFollowupFilter === 'dues' && Number(e.due_amount) <= 0) return false;
        return true;
      });
    }

    if (!activeQueueList || activeQueueList.length === 0) {
      alert('क्यू चलाने के लिए कोई संपर्क नहीं मिला!');
      return;
    }

    activeQueueIndex = 0;
    executeCurrentQueueItem();
  }

  function executeCurrentQueueItem() {
    if (activeQueueIndex >= activeQueueList.length) {
      alert('🎉 बधाई! आपकी आज की क्यू सफलतापूर्वक पूरी हो गई है!');
      selectedContactIds.clear();
      updateQueueBadge();
      renderDiaryFollowups();
      renderTodoPlanner();
      return;
    }

    const currentEntry = activeQueueList[activeQueueIndex];

    if (activeQueueMode === 'whatsapp') {
      openSmartFollowupPicker(currentEntry.id);
    } else if (activeQueueMode === 'sms') {
      const sMob = getUserMobile();
      const sName = getUserDisplayName();
      const shareId = getAppUserShareId();
      const smsBody = `नमस्ते ${currentEntry.name} जी! आरोग्यम इंडिया से ${sName}। जैविक कृषि व स्वास्थ्य उत्पादों की जानकारी हेतु देखें: https://aarogyamindia.online/?ref=${shareId}`;
      window.open(`sms:${currentEntry.mobile}?body=${encodeURIComponent(smsBody)}`, '_self');

      // Prompt for next
      setTimeout(() => {
        if (confirm(`अगले संपर्क (${activeQueueIndex + 2}/${activeQueueList.length}) पर आगे बढ़ें?`)) {
          activeQueueIndex++;
          executeCurrentQueueItem();
        }
      }, 1000);
    } else if (activeQueueMode === 'call') {
      openCallQueue(currentEntry.id);
    }
  }

  function stepQueueNext() {
    activeQueueIndex++;
    executeCurrentQueueItem();
  }

  let lastActiveCallEntry = null;

  function resolveNetworkMemberByMobile(mob) {
    const cleanMob = sanitize10DigitMobile(mob);
    if (cleanMob.length !== 10) return null;
    const loadedNodes = (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getAllLoadedNetworkNodes === 'function')
      ? window.AarogyamTeamNetwork.getAllLoadedNetworkNodes()
      : [];
    const nHit = loadedNodes.find(x => sanitize10DigitMobile(x.member_mobile) === cleanMob);
    if (nHit) {
      return {
        id: 'net_' + cleanMob,
        name: nHit.member_name || cleanMob,
        mobile: cleanMob,
        type: 'team',
        is_network_member: true,
        target_amount: getNetworkMemberWorkingTarget(nHit),
        achieved_amount: getNetworkMemberWorkingAchievement(nHit),
        retail_target: Number(nHit.consumer_target) || 0,
        retail_achieved: Number(nHit.consumer_achieved) || 0,
        power_cf: Number(nHit.power_carry_forward) || 0,
        team1_achieved: Number(nHit.team1_achieved) || 0,
        target_start_date: nHit.target_start_date || '',
        target_end_date: nHit.target_end_date || ''
      };
    }
    const netHit = (Array.isArray(cachedNetworkFollowupList) ? cachedNetworkFollowupList : []).find(n => sanitize10DigitMobile(n.mobile) === cleanMob);
    return netHit || null;
  }

  async function openCallQueue(id, mobile) {
    const { entry, entries, cleanMob } = resolveContactUnified(id, mobile);
    if (!entry) return;
    if (!entry.id) entry.id = (entry.is_network_member ? 'net_' : 'ct_') + (cleanMob || Date.now());
    lastActiveCallEntry = entry;

    if (!entry.is_network_member) {
      if (!entry.activity_log) entry.activity_log = [];
      entry.activity_log.unshift({
        type: 'call',
        remark: '📞 आउटगोइंग कॉल की गई',
        timestamp: new Date().toISOString()
      });
      entry.followup_done = true;
      const hitMob = sanitize10DigitMobile(entry.mobile || '');
      if (hitMob.length === 10 && !entries.some(x => sanitize10DigitMobile(x.mobile) === hitMob)) {
        entries.unshift(entry);
      }
      saveLocalDiaryEntries(entries);
      syncDiaryToVaultAsync(entries);
    }
    incrementTodayActionCount('call');

    try { window.open(`tel:${entry.mobile}`, '_self'); } catch (_) {}

    setTimeout(() => {
      openCallRemarkModalForContact(entry.id, entry.mobile);
    }, 800);
  }

  function findEntryForCallRemarkModal(entries) {
    const idEl = document.getElementById('callRemarkContactId');
    const rawId = idEl ? String(idEl.value || '').trim() : '';
    const modalMob = idEl ? sanitize10DigitMobile(idEl.dataset.mobile || '') : '';
    const rawAsMob = sanitize10DigitMobile(rawId);
    const activeTarget = (typeof hubCurrentQueueIndex !== 'undefined') ? getHubQueueList()[hubCurrentQueueIndex] : null;
    let entry = null;
    if (rawId || modalMob) {
      entry = entries.find(item =>
        (rawId && item.id != null && String(item.id) === rawId) ||
        (modalMob && sanitize10DigitMobile(item.mobile || '') === modalMob) ||
        (rawAsMob.length === 10 && sanitize10DigitMobile(item.mobile || '') === rawAsMob)
      );
    }
    if (!entry && !rawId && !modalMob && activeTarget) {
      const aMob = sanitize10DigitMobile(activeTarget.mobile || '');
      entry = entries.find(item =>
        (activeTarget.id != null && item.id != null && String(item.id) === String(activeTarget.id)) ||
        (aMob && sanitize10DigitMobile(item.mobile || '') === aMob)
      );
    }
    if (!entry) {
      const lookupMob = modalMob || rawAsMob || sanitize10DigitMobile(activeTarget?.mobile || '');
      if (lookupMob.length === 10) {
        entry = resolveNetworkMemberByMobile(lookupMob) || resolveKbCustomerByMobile(lookupMob) || lastActiveCallEntry;
      }
    }
    return entry;
  }

  // Quick 1-Tap Call Outcome Handlers (Points 6 & 7)
  function recordQuickCallOutcome(outcomeType) {
    const entries = getLocalDiaryEntries();
    const entry = findEntryForCallRemarkModal(entries);
    if (!entry) return;

    if (!entry.activity_log) entry.activity_log = [];

    let remarkText = '';
    let badgeText = '';
    if (outcomeType === 'not_received') {
      remarkText = '📵 कॉल नहीं उठाया (Do Not Receive)';
      badgeText = 'कॉल नहीं उठाया';
    } else if (outcomeType === 'switched_off') {
      remarkText = '📴 स्विच ऑफ / नेटवर्क क्षेत्र से बाहर (Switched Off)';
      badgeText = 'स्विच ऑफ';
    } else {
      remarkText = (document.getElementById('callRemarkText')?.value || '').trim() || '📞 कॉल पर बातचीत संपन्न';
      badgeText = 'बातचीत पूरी';
    }

    const nextDate = document.getElementById('callRemarkNextDate')?.value || '';

    entry.activity_log.unshift({
      type: 'call_' + outcomeType,
      remark: remarkText,
      timestamp: new Date().toISOString(),
      next_followup_date: nextDate
    });

    if (nextDate) entry.next_followup_date = nextDate;
    entry.followup_done = true;
    const qCleanMob = sanitize10DigitMobile(entry.mobile || '');
    const qIdx = entries.findIndex(x => sanitize10DigitMobile(x.mobile) === qCleanMob);
    if (qIdx >= 0) entries[qIdx] = Object.assign({}, entries[qIdx], entry);
    else entries.unshift(entry);
    if (Array.isArray(cachedNetworkFollowupList)) {
      const cHit = cachedNetworkFollowupList.find(n => sanitize10DigitMobile(n.mobile) === qCleanMob);
      if (cHit) { cHit.activity_log = entry.activity_log; cHit.last_remark = remarkText; cHit.next_followup_date = entry.next_followup_date || ''; }
    }

    saveLocalDiaryEntries(entries);
    syncDiaryToVaultAsync(entries);

    // Increment today's call counter & update To-Do dynamic score
    incrementTodayActionCount('call');

    closeCallRemarkModal();
    if (typeof renderTodoPlanner === 'function') renderTodoPlanner();
    if (typeof renderDiaryFollowups === 'function') renderDiaryFollowups();
    if (typeof renderGrowthProjection === 'function') renderGrowthProjection();

    // Auto-advance Follow-up Hub Queue immediately on quick outcome to next contact
    if (typeof hubCurrentQueueIndex !== 'undefined') {
      const hList = getHubQueueList();
      if (hList.length > 0) {
        if (hubCurrentQueueIndex < hList.length - 1) {
          hubCurrentQueueIndex++;
        } else {
          hubCurrentQueueIndex = 0;
        }
        updateHubQueueProgressUI();
      }
    }
    if (typeof showToast === 'function') showToast(`✅ परिणाम दर्ज: ${badgeText} (अगला संपर्क लोड हुआ)`, 'success');
  }

  function closeCallRemarkModal() {
    const modal = document.getElementById('callRemarkModal');
    if (modal) {
      modal.classList.remove('show');
      modal.classList.remove('active');
      modal.style.removeProperty('display');
      modal.style.setProperty('display', 'none', 'important');
    }
    const planModal = document.getElementById('remarkAndPlanModal');
    if (planModal) {
      planModal.classList.remove('show');
      planModal.classList.remove('active');
      planModal.style.removeProperty('display');
      planModal.style.setProperty('display', 'none', 'important');
    }
    const btn = document.getElementById('callRemarkSubmitBtn');
    if (btn) {
      btn.disabled = false;
      btn.textContent = '✓ सुरक्षित करें';
    }
    const targetAmtEl = document.getElementById('callRemarkTargetAmount');
    if (targetAmtEl) { targetAmtEl.value = ''; targetAmtEl.disabled = false; targetAmtEl.readOnly = false; }
    const achievedAmtEl = document.getElementById('callRemarkAchievedAmount');
    if (achievedAmtEl) { achievedAmtEl.value = ''; achievedAmtEl.disabled = false; achievedAmtEl.readOnly = false; }
    const tStartEl = document.getElementById('callRemarkTargetStartDate');
    if (tStartEl) { tStartEl.value = ''; tStartEl.disabled = false; }
    const tEndEl = document.getElementById('callRemarkTargetEndDate');
    if (tEndEl) { tEndEl.value = ''; tEndEl.disabled = false; }
    const pwrRow = document.getElementById('callRemarkPowerRow');
    if (pwrRow) pwrRow.style.display = 'none';
    const pwrEl = document.getElementById('callRemarkPowerAmount');
    if (pwrEl) { pwrEl.value = ''; pwrEl.disabled = false; pwrEl.readOnly = false; }
    const crossNoticeEl = document.getElementById('callRemarkCrossLineNotice');
    if (crossNoticeEl) crossNoticeEl.style.display = 'none';
    const remarkText = document.getElementById('callRemarkText');
    if (remarkText) remarkText.value = '';
  }

  async function saveCallRemark(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const btn = document.getElementById('callRemarkSubmitBtn') || (e && e.target);
    if (btn) {
      btn.disabled = true;
      btn.textContent = '✓ सुरक्षित हो रहा है...';
    }

    try {
      const remark = (document.getElementById('callRemarkText')?.value || '').trim();
      const finalRemark = remark || '📞 कॉल पर बातचीत संपन्न';
      const nextDate = document.getElementById('callRemarkNextDate')?.value || '';
      const rawTargetStr = (document.getElementById('callRemarkTargetAmount')?.value ?? '').trim();
      const rawAchievedStr = (document.getElementById('callRemarkAchievedAmount')?.value ?? '').trim();
      const targetAmt = rawTargetStr === '' ? 0 : Math.max(0, Number(rawTargetStr) || 0);
      const achievedAmt = rawAchievedStr === '' ? 0 : Math.max(0, Number(rawAchievedStr) || 0);
      const targetStartDate = document.getElementById('callRemarkTargetStartDate')?.value || '';
      const targetEndDate = document.getElementById('callRemarkTargetEndDate')?.value || '';
      const radarTargets = getRadarTargets();
      const isCustomTargetDates = Boolean(
        (targetStartDate && targetStartDate !== (radarTargets.startDate || '')) ||
        (targetEndDate && targetEndDate !== (radarTargets.endDate || ''))
      );

      const entries = getLocalDiaryEntries();
      const entry = findEntryForCallRemarkModal(entries);
      if (entry) {
        if (!entry.activity_log) entry.activity_log = [];
        entry.activity_log.unshift({
          type: 'call',
          remark: finalRemark,
          target_amount: targetAmt,
          achieved_amount: achievedAmt,
          target_start_date: targetStartDate || radarTargets.startDate || '',
          target_end_date: targetEndDate || radarTargets.endDate || '',
          timestamp: new Date().toISOString(),
          next_followup_date: nextDate
        });
        if (nextDate) entry.next_followup_date = nextDate;
        const netMobSetSave = new Set(
          ((window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getAllLoadedNetworkNodes === 'function')
            ? window.AarogyamTeamNetwork.getAllLoadedNetworkNodes()
            : []).map(n => sanitize10DigitMobile(n.member_mobile)).filter(m => m.length === 10)
        );
        const cleanEntryMobSave = sanitize10DigitMobile(entry.mobile || '');
        const isNetSave = Boolean(entry.is_network_member || (cleanEntryMobSave.length === 10 && netMobSetSave.has(cleanEntryMobSave)));
        const isCrossLockedSave = Boolean(entry.cross_line_locked && !isNetSave);
        if (isCrossLockedSave) {
          entry.target_amount = 0;
          entry.achieved_amount = 0;
          entry.target_dates_custom = false;
          entry.target_start_date = '';
          entry.target_end_date = '';
          entry.is_side_diary = true;
        } else {
          // Direct bidirectional update: allows increasing, decreasing, OR resetting to 0
          entry.target_amount = targetAmt;
          if (targetAmt > 0) {
            entry.target_dates_custom = isCustomTargetDates;
            if (isCustomTargetDates) {
              entry.target_start_date = targetStartDate;
              entry.target_end_date = targetEndDate;
            } else {
              entry.target_start_date = '';
              entry.target_end_date = '';
            }
          } else {
            entry.target_dates_custom = false;
            entry.target_start_date = '';
            entry.target_end_date = '';
          }
          entry.achieved_amount = achievedAmt;
        }
        entry.followup_done = true;
        if (isNetSave) {
          entry.type = 'team';
          entry.is_network_member = true;
          entry.is_side_diary = true;
          entry.promoted_to_team = true;
          entry.cross_line_locked = false;
        }
        // ALWAYS store ONE unified canonical record in localDiary + cloud Vault so Diary/Followup/To-Do/Tree ALWAYS match 100%!
        const existingMatchIdx = entries.findIndex(x => sanitize10DigitMobile(x.mobile) === cleanEntryMobSave);
        if (existingMatchIdx >= 0) {
          entries[existingMatchIdx] = Object.assign({}, entries[existingMatchIdx], entry);
        } else {
          entries.unshift(entry);
        }
        saveLocalDiaryEntries(entries);
        syncDiaryToVaultAsync(entries);
        if (isNetSave && Array.isArray(cachedNetworkFollowupList)) {
          const cItem = cachedNetworkFollowupList.find(n => sanitize10DigitMobile(n.mobile) === cleanEntryMobSave);
          if (cItem) {
            cItem.target_amount = targetAmt;
            cItem.achieved_amount = achievedAmt;
            cItem.remaining_amount = Math.max(0, targetAmt - achievedAmt);
            cItem.next_followup_date = nextDate || cItem.next_followup_date || '';
            cItem.activity_log = entry.activity_log;
            cItem.last_remark = finalRemark;
          }
        }
        incrementTodayActionCount('call');
        const retRow = document.getElementById('callRemarkRetailRow');
        const isRetailShown = retRow && retRow.style.display !== 'none';
        const retTargetVal = isRetailShown ? Math.max(0, Number(document.getElementById('callRemarkRetailTargetAmount')?.value || 0) || 0) : undefined;
        const retAchVal = isRetailShown ? Math.max(0, Number(document.getElementById('callRemarkRetailAchievedAmount')?.value || 0) || 0) : undefined;
        const pwrRow = document.getElementById('callRemarkPowerRow');
        const isPowerShown = pwrRow && pwrRow.style.display !== 'none';
        const pwrVal = isPowerShown ? Math.max(0, Number(document.getElementById('callRemarkPowerAmount')?.value || 0) || 0) : undefined;
        if (isPowerShown && !isCrossLockedSave) {
          entry.power_cf = pwrVal;
          if (Array.isArray(cachedNetworkFollowupList)) {
            const cP = cachedNetworkFollowupList.find(n => sanitize10DigitMobile(n.mobile) === cleanEntryMobSave);
            if (cP) {
              cP.power_cf = pwrVal;
              cP.total_power_available = pwrVal + (Number(cP.team1_achieved) || 0);
            }
          }
        }
        if (isCrossLockedSave) {
          // Strictly private Side Diary remark only — never alter cross-line user cloud target or own retail target
        } else if ((isNetSave || (entry.type === 'team' && !entry.is_side_diary)) && window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.syncMemberRemarkToCloud === 'function') {
          await window.AarogyamTeamNetwork.syncMemberRemarkToCloud(
            entry.mobile,
            targetAmt,
            achievedAmt,
            targetStartDate,
            targetEndDate,
            true,
            (isRetailShown || isPowerShown) ? { retailTarget: retTargetVal, retailAchieved: retAchVal, powerAmount: pwrVal } : null
          ).catch(() => { });
        } else if (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.syncOwnTargetToCloud === 'function') {
          await window.AarogyamTeamNetwork.syncOwnTargetToCloud(getRadarTargets(), false, { fromSurveyRemark: true }).catch(() => { });
        }
      }
    } catch (err) {
      console.warn('saveCallRemark notice:', err);
    } finally {
      closeCallRemarkModal();
    }

    try { if (typeof renderDiaryFollowups === 'function') renderDiaryFollowups(); } catch (_) { }
    try { if (typeof renderTodoPlanner === 'function') renderTodoPlanner(); } catch (_) { }
    try { if (typeof renderTeamNetworkTodoSection === 'function') renderTeamNetworkTodoSection(); } catch (_) { }
    try { if (typeof renderGrowthProjection === 'function') renderGrowthProjection(true); } catch (_) { }
    try { if (typeof renderAllocatedTargetsList === 'function' && isAllocatedTargetsListOpen) renderAllocatedTargetsList(); } catch (_) { }

    // Auto-advance Follow-up Hub Queue to next contact immediately
    try {
      if (typeof hubCurrentQueueIndex !== 'undefined') {
        const hList = getHubQueueList();
        if (hList.length > 0) {
          if (hubCurrentQueueIndex < hList.length - 1) {
            hubCurrentQueueIndex++;
          } else {
            hubCurrentQueueIndex = 0;
          }
          updateHubQueueProgressUI();
        }
      }
      if (activeQueueList.length > 0 && activeQueueIndex < activeQueueList.length - 1) {
        activeQueueIndex++;
        executeCurrentQueueItem();
      }
    } catch (_) { }
    if (typeof showToast === 'function') showToast('✅ रिमार्क व टारगेट सुरक्षित हुआ! अगला संपर्क लोड हो गया।', 'success');
  }

  function handleEditMainSubjectChange(val) {
    const subSel = document.getElementById("editContactSubItem");
    if (!subSel) return;
    const items = hubCatalogData[val] || [];
    subSel.innerHTML = items.map((it, idx) => `
      <option value="${it.id}" ${idx === 0 ? "selected" : ""}>${it.title}</option>
    `).join("");
  }

  function populateEditSubItemDropdown(subjectVal, selectedSubId) {
    const subSel = document.getElementById("editContactSubItem");
    if (!subSel) return;
    const items = hubCatalogData[subjectVal] || [];
    subSel.innerHTML = items.map(it => `
      <option value="${it.id}" ${it.id === selectedSubId ? "selected" : ""}>${it.title}</option>
    `).join("");
  }

  // Edit / Upgrade Contact Category Modal (Deep Omnichannel Resolver)
  function openEditCategoryModal(id, mob) {
    const rawMob = mob || id || "";
    const cleanMobile = sanitize10DigitMobile(rawMob);
    let entry = findContactAnywhere(cleanMobile || id);
    if (!entry) {
      const entries = getLocalDiaryEntries();
      entry = entries.find(e => String(e.id) === String(id) || (e.mobile && sanitize10DigitMobile(e.mobile) === cleanMobile));
    }
    if (!entry && cleanMobile.length === 10) {
      entry = { id: id || cleanMobile, name: "संपर्क (" + cleanMobile + ")", mobile: cleanMobile, place: "", type: "customer" };
    }
    if (!entry) {
      alert("संपर्क विवरण नहीं मिला।");
      return;
    }

    const modal = document.getElementById("editCategoryModal");
    if (!modal) {
      console.warn("editCategoryModal element not found in DOM");
      return;
    }

    const idEl = document.getElementById("editContactId");
    const nameEl = document.getElementById("editContactName");
    const mobEl = document.getElementById("editContactMobile");
    const placeEl = document.getElementById("editContactPlace");
    const typeEl = document.getElementById("editContactType");
    const statusEl = document.getElementById("editContactTeamStatus");
    const netsurfEl = document.getElementById("editContactNetsurfId");
    const needEl = document.getElementById("editContactNeed");
    const activeEl = document.getElementById("editContactIsActive");

    if (idEl) idEl.value = entry.id || id || cleanMobile || "";
    if (nameEl) nameEl.value = entry.name || "";
    if (mobEl) mobEl.value = entry.mobile || cleanMobile || "";
    if (placeEl) placeEl.value = entry.place || "";
    if (typeEl) typeEl.value = entry.type || "customer";
    if (statusEl) statusEl.value = entry.team_status || "prospect";
    if (netsurfEl) netsurfEl.value = entry.netsurf_id || "";

    const normNeed = normalizeNeedKey(entry.need);
    if (needEl) {
      needEl.value = normNeed;
      populateEditSubItemDropdown(normNeed, entry.sub_item_id);
    }

    if (activeEl) {
      const isAct = Boolean(entry.is_active === true || entry.is_active === "true" || entry.role === "admin" || entry.membership_level === "vip");
      activeEl.value = isAct ? "active" : "inactive";
    }

    const customFilterEl = document.getElementById("editContactCustomFilter");
    if (customFilterEl) {
      customFilterEl.value = entry.custom_filter || (entry.type === 'team' ? (entry.netsurf_id ? 'company' : (entry.is_active ? 'aarogyam_active' : 'aarogyam_inactive')) : '');
    }

    handleEditTypeChange(entry.type || "customer");

    modal.classList.add("show");
    modal.style.removeProperty("display");
    modal.style.setProperty("display", "flex", "important");
    modal.style.setProperty("z-index", "2147483647", "important");
  }

  function closeEditCategoryModal() {
    const modal = document.getElementById("editCategoryModal");
    if (modal) {
      modal.classList.remove("show");
      modal.style.removeProperty("display");
      modal.style.setProperty("display", "none", "important");
    }
  }

  function handleEditTypeChange(type) {
    const wrap = document.getElementById("editTeamStageWrap");
    if (wrap) {
      wrap.style.display = (type === "team") ? "block" : "none";
    }
  }

  function saveEditedContact(e) {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    const id = document.getElementById("editContactId")?.value;
    const name = (document.getElementById("editContactName")?.value || "").trim();
    const mobile = (document.getElementById("editContactMobile")?.value || id || "").replace(/\D/g, "").slice(-10);
    const place = (document.getElementById("editContactPlace")?.value || "").trim();
    const type = document.getElementById("editContactType")?.value || "customer";
    const teamStatus = document.getElementById("editContactTeamStatus")?.value || "prospect";
    const netsurfId = (document.getElementById("editContactNetsurfId")?.value || "").trim();
    const need = document.getElementById("editContactNeed")?.value || "crop_doctor";
    const customFilter = (document.getElementById("editContactCustomFilter")?.value || "").trim();
    const subItemId = document.getElementById("editContactSubItem")?.value || "";
    const subItemTitle = document.getElementById("editContactSubItem")?.selectedOptions?.[0]?.textContent || "";
    const isActiveVal = document.getElementById("editContactIsActive")?.value === "active";

    if (!name) {
      alert("कृपया वैध नाम भरें!");
      return;
    }

    // 1. Update / Upsert in Local Diary
    const entries = getLocalDiaryEntries();
    let entry = entries.find(item => String(item.id) === String(id) || (item.mobile && item.mobile.replace(/\D/g, "").slice(-10) === mobile));
    if (entry) {
      entry.name = name;
      entry.place = place;
      entry.type = type;
      entry.netsurf_id = netsurfId;
      entry.need = need;
      entry.sub_item_id = subItemId;
      entry.sub_item_title = subItemTitle;
      entry.is_active = isActiveVal;
      if (customFilter) entry.custom_filter = customFilter;
      if (type === "team") entry.team_status = teamStatus;
      else if (type === "autoship") { entry.is_autoship = true; if (!entry.autoship_month) entry.autoship_month = 1; }
      entry.updated_at = new Date().toISOString();
    } else {
      entry = {
        id: "entry_" + Date.now(),
        name: name,
        mobile: mobile,
        place: place,
        type: type,
        team_status: type === "team" ? teamStatus : undefined,
        netsurf_id: netsurfId,
        need: need,
        sub_item_id: subItemId,
        sub_item_title: subItemTitle,
        is_active: isActiveVal,
        custom_filter: customFilter,
        is_autoship: type === "autoship",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      entries.unshift(entry);
    }
    saveLocalDiaryEntries(entries);

    // 2. Update Direct Referrals Cache if present
    try {
      let refs = JSON.parse(localStorage.getItem("AI_DIRECT_REFERRALS_CACHE") || "[]");
      let refUpdated = false;
      refs = refs.map(r => {
        if (String(r.id) === String(id) || (r.mobile && r.mobile.replace(/\D/g, "").slice(-10) === mobile)) {
          refUpdated = true;
          return {
            ...r,
            full_name: name,
            district: place,
            address: place,
            netsurf_id: netsurfId,
            is_active: isActiveVal
          };
        }
        return r;
      });
      if (refUpdated) localStorage.setItem("AI_DIRECT_REFERRALS_CACHE", JSON.stringify(refs));
    } catch (_) { }

    // 3. Update Khatabook if present
    try {
      let kb = getKbEntries();
      let kbUpdated = false;
      kb = kb.map(k => {
        if (String(k.id) === String(id) || (k.customer_mobile && k.customer_mobile.replace(/\D/g, "").slice(-10) === mobile)) {
          kbUpdated = true;
          return { ...k, customer_name: name, customer_place: place };
        }
        return k;
      });
      if (kbUpdated) saveKbEntries(kb);
    } catch (_) { }

    // 4. Push update to Supabase surveys if connected
    try {
      if (window.supabase && typeof window.supabase.createClient === "function" && mobile.length === 10) {
        const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
        client.from("surveys").update({
          name: name,
          district: place,
          village: place,
          occupation: type === "team" ? "टीम साथी" : (type === "autoship" ? "ऑटो कंज्यूमर (AC)" : "किसान / ग्राहक")
        }).eq("mobile", mobile).then(() => { }).catch(() => { });
      }
    } catch (_) { }

    closeEditCategoryModal();
    if (typeof renderEntryPageContactList === "function") renderEntryPageContactList(entryPageCurrentPage);
    if (typeof renderDiaryFollowups === "function") renderDiaryFollowups();
    if (typeof renderDiaryLedger === "function") renderDiaryLedger();
    if (typeof renderDirectTeamCards === "function") renderDirectTeamCards();
    if (typeof updateHubQueueProgressUI === "function") updateHubQueueProgressUI();
    if (typeof alert === "function") alert("✓ संपर्क जानकारी व श्रेणी सफलतापूर्वक अपडेट हो गई!");
    if (typeof showToast === "function") showToast("✓ संपर्क जानकारी व श्रेणी सफलतापूर्वक अपडेट हो गई!", "success");

    if (window.AarogyamTeamSecurity && typeof window.AarogyamTeamSecurity.checkFirstTimeOptInPrompt === 'function') {
      setTimeout(() => {
        window.AarogyamTeamSecurity.checkFirstTimeOptInPrompt();
      }, 700);
    }
  }

  // -------------------------------------------------------------
  // CONTACT PASSBOOK HISTORY & ACTION PLAN ENGINE (Point 7)
  // -------------------------------------------------------------
  function formatNeedBadge(need) {
    if (!need) return '';
    const n = String(need).toLowerCase().trim();
    if (n === 'business_plan' || n.includes('business') || n.includes('plan') || n.includes('बिज़नेस') || n.includes('बिजनेस')) return '🎯 बिज़नेस प्लान';
    if (n === 'crop_doctor' || n.includes('crop') || n.includes('doctor') || n.includes('कृषि') || n.includes('फसल')) return '🌱 फसल / Biofit';
    if (n === 'health_wellness' || n.includes('health') || n.includes('wellness') || n.includes('स्वास्थ्य') || n.includes('नेचुरा')) return '💊 स्वास्थ्य / Naturamore';
    if (n === 'beauty_care' || n.includes('beauty') || n.includes('skin') || n.includes('सौंदर्य')) return '✨ सौंदर्य / Herbs';
    if (n === 'pashupalan' || n.includes('pashu') || n.includes('cfc') || n.includes('डेयरी') || n.includes('पशु')) return '🐄 पशुपालन / CFC';
    if (n === 'autoship_rem' || n.includes('autoship')) return '🎁 ऑटोशिप';
    if (n === 'khata_due' || n.includes('khata') || n.includes('बकाया') || n.includes('उधारी')) return '💰 उधारी / खाता';
    return String(need).replace(/_/g, ' ');
  }

  function openContactHistoryModal(id, mobile) {
    const resolved = resolveContactUnified(id, mobile);
    const entry = resolved.entry;
    if (!entry) {
      if (typeof showToast === 'function') showToast('⚠️ संपर्क विवरण नहीं मिला!', 'warning');
      else alert('संपर्क विवरण नहीं मिला!');
      return;
    }

    let modal = document.getElementById('contactHistoryModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'contactHistoryModal';
      modal.className = 'game-modal-overlay';
      modal.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:2147483647; align-items:center; justify-content:center; padding:16px; box-sizing:border-box;';
      document.body.appendChild(modal);
    }

    const logs = Array.isArray(entry.activity_log) ? entry.activity_log : [];
    const logsHtml = logs.length === 0 ? `
      <div style="text-align:center; padding:24px; color:#64748b; font-size:0.86rem; font-weight:700;">
        <div style="font-size:2rem; margin-bottom:6px;">📜</div>
        अभी इस संपर्क की कोई कॉल या मैसेज हिस्ट्री दर्ज नहीं है।
      </div>
    ` : logs.map(l => {
      let bBg = '#fef3c7', bColor = '#b45309', bText = '📞 कॉल बातचीत';
      if (l.type?.includes('whatsapp')) { bBg = '#dcfce7'; bColor = '#15803d'; bText = '💬 WhatsApp संदेश'; }
      else if (l.type?.includes('sms')) { bBg = '#e0f2fe'; bColor = '#0369a1'; bText = '📱 SMS'; }
      else if (l.type?.includes('not_received')) { bBg = '#fee2e2'; bColor = '#dc2626'; bText = '📵 नहीं उठाया'; }
      else if (l.type?.includes('switched_off')) { bBg = '#ffedd5'; bColor = '#c2410c'; bText = '📴 स्विच ऑफ'; }
      else if (l.type?.includes('plan')) { bBg = '#f3e8ff'; bColor = '#7e22ce'; bText = '📅 कार्य योजना'; }

      return `
        <div style="background:#ffffff; border:1.5px solid #cbd5e1; border-left:4px solid ${bColor}; border-radius:8px; padding:10px 12px; margin-bottom:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <span style="background:${bBg}; color:${bColor}; font-size:0.72rem; font-weight:900; padding:2px 8px; border-radius:6px;">${bText}</span>
            <span style="font-size:0.72rem; color:#64748b; font-weight:700;">${new Date(l.timestamp || Date.now()).toLocaleString('hi-IN')}</span>
          </div>
          <div style="font-size:0.86rem; font-weight:800; color:#0f172a; line-height:1.4;">${l.remark || 'संपर्क गतिविधि दर्ज'}</div>
          ${l.product_goal ? `<div style="font-size:0.78rem; font-weight:800; color:#16a34a; margin-top:4px;">🎯 उत्पाद/प्लान लक्ष्य: ${l.product_goal}</div>` : ''}
          ${l.next_followup_date ? `<div style="font-size:0.75rem; color:#2563eb; font-weight:700; margin-top:2px;">⏰ अगली बातचीत: ${l.next_followup_date}</div>` : ''}
        </div>
      `;
    }).join('');

    modal.innerHTML = `
      <div style="background:#ffffff; border:2px solid #000000; border-radius:14px; max-width:500px; width:100%; max-height:85vh; overflow-y:auto; padding:18px; box-shadow:0 16px 40px rgba(0,0,0,0.5); font-family:inherit;">
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #000000; padding-bottom:8px; margin-bottom:12px;">
          <div>
            <h3 style="margin:0; font-size:1.1rem; font-weight:900; color:#000000;">📜 पूरी पासबुक हिस्ट्री</h3>
            <span style="font-size:0.82rem; font-weight:800; color:#0052cc;">${entry.name} (📞 +91 ${entry.mobile})</span>
          </div>
          <button type="button" onclick="document.getElementById('contactHistoryModal').style.display='none'" style="background:#dc2626; border:2px solid #000000; color:#ffffff; font-weight:900; width:30px; height:30px; border-radius:50%; cursor:pointer;">✕</button>
        </div>
        <div style="max-height:55vh; overflow-y:auto; padding-right:4px;">
          ${logsHtml}
        </div>
        <div style="margin-top:14px; display:flex; gap:8px;">
          <button type="button" onclick="document.getElementById('contactHistoryModal').style.display='none'; window.AarogyamETailer.openRemarkAndPlanModal('${entry.id || ""}', '${entry.mobile || ""}')" style="flex:1; background:#16a34a; color:#ffffff; border:2px solid #000000; border-radius:8px; padding:10px; font-weight:900; cursor:pointer;">
            📝 नया रिमार्क / योजना जोड़ें
          </button>
          <button type="button" onclick="document.getElementById('contactHistoryModal').style.display='none'" style="background:#64748b; color:#ffffff; border:none; border-radius:8px; padding:10px 16px; font-weight:900; cursor:pointer;">
            बंद करें
          </button>
        </div>
      </div>
    `;

    modal.style.removeProperty('display');
    modal.style.setProperty('display', 'flex', 'important');
  }

  function switchTodoMasterTab(tabName) {
    const isNet = tabName === 'network';
    const dBtn = document.getElementById('btnTodoMasterDiary');
    const nBtn = document.getElementById('btnTodoMasterNetwork');
    const dSec = document.getElementById('todoDiaryMasterSections');
    const nSec = document.getElementById('todoNetworkMasterSection');
    if (dSec) dSec.style.display = isNet ? 'none' : 'block';
    if (nSec) nSec.style.display = isNet ? 'block' : 'none';
    if (dBtn) {
      dBtn.style.background = isNet ? '#1e293b' : '#0284c7';
      dBtn.style.color = isNet ? '#cbd5e1' : '#ffffff';
    }
    if (nBtn) {
      nBtn.style.background = isNet ? '#7c3aed' : '#1e293b';
      nBtn.style.color = isNet ? '#ffffff' : '#cbd5e1';
    }
    if (isNet) return renderTeamNetworkTodoSection(true);
  }

  let todoNetworkSearchQuery = '';
  let todoNetworkFilterType = 'pending_all'; // 'pending_all' | 'no_target' | 'incomplete' | 'team_1' | 'team_2' | 'g1' | 'all'
  let todoNetworkCurrentPage = 1;
  const todoNetworkPageSize = 15;

  function handleTodoNetworkSearch(q) {
    todoNetworkSearchQuery = String(q || '').trim().toLowerCase();
    todoNetworkCurrentPage = 1;
    renderTeamNetworkTodoSection(false);
  }

  function setTodoNetworkFilter(f) {
    todoNetworkFilterType = f || 'pending_all';
    todoNetworkCurrentPage = 1;
    document.querySelectorAll('.todo-net-filter-btn').forEach(btn => {
      const act = btn.getAttribute('data-filter') === todoNetworkFilterType;
      btn.style.background = act ? '#7c3aed' : '#ffffff';
      btn.style.color = act ? '#ffffff' : '#4c1d95';
      btn.style.border = act ? 'none' : '1px solid #c4b5fd';
    });
    renderTeamNetworkTodoSection(false);
  }

  function changeTodoNetworkPage(p) {
    todoNetworkCurrentPage = Math.max(1, Number(p) || 1);
    renderTeamNetworkTodoSection(false);
    const mEl = document.getElementById('todoNetworkListMount');
    if (mEl) mEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function renderTeamNetworkTodoSection(forceCloud) {
    const mount = document.getElementById('todoNetworkListMount');
    const badgeEl = document.getElementById('todoNetworkBadgeCount');
    if (!mount && !badgeEl) return;

    const mapServerNode = (r) => {
      const mMob = sanitize10DigitMobile(r.member_mobile);
      const dHit = getLocalDiaryEntries().find(d => sanitize10DigitMobile(d && d.mobile) === mMob);
      const tgt = (Number(r.self_target) || 0) + (Number(r.team2_target) || 0);
      const ach = (Number(r.self_achieved) || 0) + (Number(r.team2_achieved) || 0);
      const myM = getUserMobile();
      return {
        id: 'net_' + mMob,
        mobile: mMob,
        name: r.member_name || mMob,
        cid: r.company_distributor_id || '',
        share_id: r.member_share_id || '',
        is_g1: sanitize10DigitMobile(r.gen1_sponsor_mobile) === myM,
        root_side: r.root_side === 'team_2' ? 'team_2' : 'team_1',
        target_amount: tgt,
        achieved_amount: ach,
        retail_target: Number(r.consumer_target) || 0,
        retail_achieved: Number(r.consumer_achieved) || 0,
        power_cf: Number(r.power_carry_forward) || 0,
        team1_achieved: Number(r.team1_achieved) || 0,
        total_power_available: (Number(r.power_carry_forward) || 0) + (Number(r.team1_achieved) || 0),
        activity_log: Array.isArray(dHit?.activity_log) ? dHit.activity_log : []
      };
    };

    // Lakh-Scale Zero-Egress: Try Postgres paginated RPC first (only fetches 15 rows for current filter/page!)
    let serverPage = null;
    if (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.searchDownlineMembersServer === 'function') {
      const srvScope = todoNetworkFilterType || 'pending_all';
      const off = Math.max(0, (todoNetworkCurrentPage - 1) * todoNetworkPageSize);
      serverPage = await window.AarogyamTeamNetwork.searchDownlineMembersServer({
        query: todoNetworkSearchQuery || '',
        scope: srvScope,
        offset: off,
        limit: todoNetworkPageSize,
        forceCloud: Boolean(forceCloud)
      }).catch(() => null);
    }

    if (serverPage && serverPage.ok && Array.isArray(serverPage.rows)) {
      const totalMatched = Number(serverPage.total_count) || 0;
      const pendingAllCount = Number(serverPage.pending_count) || 0;
      if (badgeEl) badgeEl.textContent = String(pendingAllCount);
      if (!mount) return;
      const statsBar = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:7px 10px;margin-bottom:8px;font-size:0.76rem;font-weight:700;color:#334155;">
          <span>📋 कुल दिख रहे: <strong>${totalMatched.toLocaleString('hi-IN')}</strong> (बिना टारगेट/अधूरे: <strong>${pendingAllCount.toLocaleString('hi-IN')}</strong>)</span>
          <span>15 प्रति पेज</span>
        </div>
      `;
      if (serverPage.rows.length === 0) {
        mount.innerHTML = statsBar + '<div style="text-align:center;padding:16px;background:#f0fdf4;border:1px solid #16a34a;border-radius:10px;color:#15803d;font-weight:700;">🎉 इस फ़िल्टर में कोई बकाया कार्य नहीं मिला!</div>';
        return;
      }
      const paged = serverPage.rows.map(mapServerNode);
      if (!Array.isArray(cachedNetworkFollowupList)) cachedNetworkFollowupList = [];
      paged.forEach(pm => {
        const idx = cachedNetworkFollowupList.findIndex(x => sanitize10DigitMobile(x.mobile) === pm.mobile);
        if (idx >= 0) cachedNetworkFollowupList[idx] = Object.assign({}, cachedNetworkFollowupList[idx], pm);
        else cachedNetworkFollowupList.push(pm);
      });
      const totalPages = Math.ceil(totalMatched / todoNetworkPageSize) || 1;
      const cardsHtml = paged.map(m => {
        const logs = Array.isArray(m.activity_log) ? m.activity_log : [];
        const pwr = Math.max(0, Number(m.total_power_available) || 0);
        return `
          <div style="background:#ffffff;border:1px solid #cbd5e1;border-left:4px solid #7c3aed;border-radius:10px;padding:10px;">
            <div style="min-width:0;">
              <strong style="font-size:0.90rem;font-weight:800;color:#0f172a;">${m.name} ${m.cid ? '(' + m.cid + ')' : ''}</strong>
              <div style="font-size:0.74rem;color:#475569;font-weight:700;">📱 ${m.mobile} • ${m.root_side === 'team_2' ? '⚡ Team 2' : '💪 Team 1'}${m.is_g1 ? ' • 🌱 G1' : ''}</div>
              <div style="font-size:0.75rem;font-weight:700;color:#0052cc;margin-top:2px;">🎯 टीम: ₹${(Number(m.target_amount) || 0).toLocaleString('hi-IN')} | 🏆 ₹${(Number(m.achieved_amount) || 0).toLocaleString('hi-IN')}${m.retail_target > 0 ? ` • 🛍️ Retail: ₹${m.retail_target.toLocaleString('hi-IN')}` : ''}${pwr > 0 ? ` • ⚡ पावर: ₹${pwr.toLocaleString('hi-IN')}` : ''}</div>
            </div>
            ${buildUnifiedCardActionBar({
              contactId: 'net_' + m.mobile,
              mobile: m.mobile,
              historyCount: logs.length,
              waJs: (Number(m.target_amount) || 0) > 0
                ? `if(window.AarogyamTeamNetwork){window.AarogyamTeamNetwork.sendMemberTargetWhatsApp('${m.mobile}');}else{window.AarogyamETailer.openUnifiedCardWhatsApp('net_${m.mobile}','${m.mobile}');}`
                : `window.AarogyamETailer.openUnifiedCardWhatsApp('net_${m.mobile}','${m.mobile}')`
            })}
          </div>
        `;
      }).join('');
      const paginationHtml = buildTodoPaginationUI(todoNetworkCurrentPage, totalPages, totalMatched, 'changeTodoNetworkPage', '#7c3aed', '#f5f3ff');
      mount.innerHTML = statsBar + cardsHtml + paginationHtml;
      return;
    }

    let list = Array.isArray(cachedNetworkFollowupList) && !forceCloud ? cachedNetworkFollowupList : [];
    if (list.length === 0 || forceCloud) {
      try {
        if (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getNetworkMembersForFollowupAndTodo === 'function') {
          list = await window.AarogyamTeamNetwork.getNetworkMembersForFollowupAndTodo(Boolean(forceCloud));
          if (Array.isArray(list)) cachedNetworkFollowupList = list;
        }
      } catch (_) { list = []; }
    }
    const pendingAll = list.filter(m => !(Number(m.target_amount) > 0) || (Number(m.achieved_amount) || 0) < (Number(m.target_amount) || 0));
    if (badgeEl) badgeEl.textContent = String(pendingAll.length);
    if (!mount) return;

    let filtered = [...list];
    if (todoNetworkFilterType === 'pending_all') filtered = pendingAll;
    else if (todoNetworkFilterType === 'no_target') filtered = list.filter(m => !(Number(m.target_amount) > 0));
    else if (todoNetworkFilterType === 'incomplete') filtered = list.filter(m => (Number(m.target_amount) || 0) > 0 && (Number(m.achieved_amount) || 0) < (Number(m.target_amount) || 0));
    else if (todoNetworkFilterType === 'team_1') filtered = list.filter(m => m.root_side === 'team_1');
    else if (todoNetworkFilterType === 'team_2') filtered = list.filter(m => m.root_side === 'team_2');
    else if (todoNetworkFilterType === 'g1') filtered = list.filter(m => m.is_g1);

    if (todoNetworkSearchQuery) {
      const qDig = todoNetworkSearchQuery.replace(/\D/g, '');
      filtered = filtered.filter(m =>
        (m.name || '').toLowerCase().includes(todoNetworkSearchQuery) ||
        (m.cid || '').toLowerCase().includes(todoNetworkSearchQuery) ||
        (m.share_id || '').toLowerCase().includes(todoNetworkSearchQuery) ||
        (qDig.length >= 2 && String(m.mobile || '').includes(qDig))
      );
    }

    const statsBar = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:7px 10px;margin-bottom:8px;font-size:0.76rem;font-weight:700;color:#334155;">
        <span>📋 कुल दिख रहे: <strong>${filtered.length}</strong> (बिना टारगेट/अधूरे: <strong>${pendingAll.length}</strong>)</span>
        <span>15 प्रति पेज</span>
      </div>
    `;

    if (filtered.length === 0) {
      mount.innerHTML = statsBar + '<div style="text-align:center;padding:16px;background:#f0fdf4;border:1px solid #16a34a;border-radius:10px;color:#15803d;font-weight:700;">🎉 इस फ़िल्टर में कोई बकाया कार्य नहीं मिला!</div>';
      return;
    }

    const totalPages = Math.ceil(filtered.length / todoNetworkPageSize) || 1;
    if (todoNetworkCurrentPage > totalPages) todoNetworkCurrentPage = totalPages;
    if (todoNetworkCurrentPage < 1) todoNetworkCurrentPage = 1;
    const startIdx = (todoNetworkCurrentPage - 1) * todoNetworkPageSize;
    const paged = filtered.slice(startIdx, startIdx + todoNetworkPageSize);

    const cardsHtml = paged.map(m => {
      const logs = Array.isArray(m.activity_log) ? m.activity_log : [];
      const pwr = Math.max(0, Number(m.total_power_available) || ((Number(m.power_cf) || 0) + (Number(m.team1_achieved) || 0)));
      return `
        <div style="background:#ffffff;border:1px solid #cbd5e1;border-left:4px solid #7c3aed;border-radius:10px;padding:10px;">
          <div style="min-width:0;">
            <strong style="font-size:0.90rem;font-weight:800;color:#0f172a;">${m.name} ${m.cid ? '(' + m.cid + ')' : ''}</strong>
            <div style="font-size:0.74rem;color:#475569;font-weight:700;">📱 ${m.mobile} • ${m.root_side === 'team_2' ? '⚡ Team 2' : '💪 Team 1'}${m.is_g1 ? ' • 🌱 G1' : ''}</div>
            <div style="font-size:0.75rem;font-weight:700;color:#0052cc;margin-top:2px;">🎯 टीम: ₹${(Number(m.target_amount) || 0).toLocaleString('hi-IN')} | 🏆 ₹${(Number(m.achieved_amount) || 0).toLocaleString('hi-IN')}${m.retail_target > 0 ? ` • 🛍️ Retail: ₹${m.retail_target.toLocaleString('hi-IN')}` : ''}${pwr > 0 ? ` • ⚡ पावर: ₹${pwr.toLocaleString('hi-IN')}` : ''}</div>
          </div>
          ${buildUnifiedCardActionBar({
            contactId: 'net_' + m.mobile,
            mobile: m.mobile,
            historyCount: logs.length,
            waJs: (Number(m.target_amount) || 0) > 0
              ? `if(window.AarogyamTeamNetwork){window.AarogyamTeamNetwork.sendMemberTargetWhatsApp('${m.mobile}');}else{window.AarogyamETailer.openUnifiedCardWhatsApp('net_${m.mobile}','${m.mobile}');}`
              : `window.AarogyamETailer.openUnifiedCardWhatsApp('net_${m.mobile}','${m.mobile}')`
          })}
        </div>
      `;
    }).join('');

    const paginationHtml = buildTodoPaginationUI(todoNetworkCurrentPage, totalPages, filtered.length, 'changeTodoNetworkPage', '#7c3aed', '#f5f3ff');
    mount.innerHTML = statsBar + cardsHtml + paginationHtml;
  }

  function openCallRemarkModalForContact(id, mobile) {
    const resolved = resolveContactUnified(id, mobile);
    const cleanId = resolved.cleanId;
    const cleanMob = resolved.cleanMob;
    const entries = resolved.entries;
    let entry = resolved.entry;
    const cHitDirect = resolved.netHit;
    if (entry && !cHitDirect && cleanMob.length === 10 && window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getNetworkMembersForFollowupAndTodo === 'function') {
      // If network cache was not yet hydrated on To-Do/Followup, resolve silently and sync open modal inputs
      window.AarogyamTeamNetwork.getNetworkMembersForFollowupAndTodo(false).then(list => {
        if (Array.isArray(list)) cachedNetworkFollowupList = list;
        const lateHit = Array.isArray(list) ? list.find(x => sanitize10DigitMobile(x.mobile) === cleanMob) : null;
        if (!lateHit) return;
        const mEl = document.getElementById('callRemarkModal');
        const idEl = document.getElementById('callRemarkContactId');
        if (!mEl || !idEl || sanitize10DigitMobile(idEl.dataset.mobile || '') !== cleanMob) return;
        const tEl = document.getElementById('callRemarkTargetAmount');
        const aEl = document.getElementById('callRemarkAchievedAmount');
        const rr = document.getElementById('callRemarkRetailRow');
        const rTEl = document.getElementById('callRemarkRetailTargetAmount');
        const rAEl = document.getElementById('callRemarkRetailAchievedAmount');
        const pr = document.getElementById('callRemarkPowerRow');
        const pEl = document.getElementById('callRemarkPowerAmount');
        if (tEl) tEl.value = lateHit.target_amount > 0 ? String(lateHit.target_amount) : '';
        if (aEl) aEl.value = lateHit.achieved_amount > 0 ? String(lateHit.achieved_amount) : '';
        if (rr) rr.style.display = 'grid';
        if (rTEl) rTEl.value = lateHit.retail_target > 0 ? String(lateHit.retail_target) : '';
        if (rAEl) rAEl.value = lateHit.retail_achieved > 0 ? String(lateHit.retail_achieved) : '';
        if (pr) pr.style.display = 'block';
        if (pEl) pEl.value = Number(lateHit.power_cf) > 0 ? String(lateHit.power_cf) : '';
      }).catch(() => {});
    }
    if (!entry) {
      if (typeof showToast === 'function') showToast('⚠️ संपर्क विवरण नहीं मिला!', 'warning');
      else alert('संपर्क विवरण नहीं मिला!');
      return;
    }
    if (!entry.id) entry.id = 'ct_' + (cleanMob || Date.now());

    const modal = document.getElementById('callRemarkModal');
    if (modal) {
      const targetNameEl = document.getElementById('callRemarkTargetName');
      const targetIdInput = document.getElementById('callRemarkContactId');
      const remarkText = document.getElementById('callRemarkText');
      const nextDate = document.getElementById('callRemarkNextDate');
      const targetAmtEl = document.getElementById('callRemarkTargetAmount');
      const achievedAmtEl = document.getElementById('callRemarkAchievedAmount');
      const tStartEl = document.getElementById('callRemarkTargetStartDate');
      const tEndEl = document.getElementById('callRemarkTargetEndDate');

      if (targetIdInput) {
        targetIdInput.value = entry.id || entry.mobile || '';
        targetIdInput.dataset.mobile = sanitize10DigitMobile(entry.mobile || '');
      }
      const subBtn = document.getElementById('callRemarkSubmitBtn');
      if (subBtn) { subBtn.disabled = false; subBtn.textContent = '✓ सुरक्षित करें'; }
      const cleanEntryMob = sanitize10DigitMobile(entry.mobile || '');
      if (targetNameEl) targetNameEl.textContent = `${entry.name} (📱 ${cleanEntryMob})`;
      if (remarkText) remarkText.value = '';
      if (targetAmtEl) targetAmtEl.value = entry.target_amount > 0 ? String(entry.target_amount) : '';
      if (achievedAmtEl) achievedAmtEl.value = entry.achieved_amount > 0 ? String(entry.achieved_amount) : '';
      const isCrossLocked = Boolean(entry.cross_line_locked && !entry.is_network_member);
      const retRow = document.getElementById('callRemarkRetailRow');
      const retTgtEl = document.getElementById('callRemarkRetailTargetAmount');
      const retAchEl = document.getElementById('callRemarkRetailAchievedAmount');
      const pwrRow = document.getElementById('callRemarkPowerRow');
      const pwrEl = document.getElementById('callRemarkPowerAmount');
      const isTeamM = !isCrossLocked && Boolean(entry.is_network_member || entry.type === 'team');
      if (retRow) retRow.style.display = isTeamM ? 'grid' : 'none';
      if (retTgtEl) retTgtEl.value = (isTeamM && Number(entry.retail_target) > 0) ? String(entry.retail_target) : '';
      if (retAchEl) retAchEl.value = (isTeamM && Number(entry.retail_achieved) > 0) ? String(entry.retail_achieved) : '';
      if (pwrRow) pwrRow.style.display = isTeamM ? 'block' : 'none';
      if (pwrEl) {
        pwrEl.value = (isTeamM && Number(entry.power_cf) > 0) ? String(entry.power_cf) : '';
        pwrEl.disabled = isCrossLocked;
        pwrEl.readOnly = isCrossLocked;
      }
      const effDates = getEffectiveTargetDates(entry);
      if (tStartEl) { tStartEl.value = isCrossLocked ? '' : (effDates.startDate || ''); tStartEl.disabled = isCrossLocked; }
      if (tEndEl) { tEndEl.value = isCrossLocked ? '' : (effDates.endDate || ''); tEndEl.disabled = isCrossLocked; }
      if (targetAmtEl) { targetAmtEl.readOnly = isCrossLocked; targetAmtEl.disabled = isCrossLocked; if (isCrossLocked) targetAmtEl.value = ''; }
      if (achievedAmtEl) { achievedAmtEl.readOnly = isCrossLocked; achievedAmtEl.disabled = isCrossLocked; if (isCrossLocked) achievedAmtEl.value = ''; }
      let crossNoticeEl = document.getElementById('callRemarkCrossLineNotice');
      if (isCrossLocked) {
        if (!crossNoticeEl) {
          crossNoticeEl = document.createElement('div');
          crossNoticeEl.id = 'callRemarkCrossLineNotice';
          crossNoticeEl.style.cssText = 'background:#fff1f2; border:1.5px solid #fda4af; color:#9f1239; font-size:0.78rem; font-weight:800; padding:8px 10px; border-radius:8px; margin-bottom:10px;';
          if (targetAmtEl && targetAmtEl.parentElement && targetAmtEl.parentElement.parentElement) {
            targetAmtEl.parentElement.parentElement.insertBefore(crossNoticeEl, targetAmtEl.parentElement);
          } else {
            modal.appendChild(crossNoticeEl);
          }
        }
        if (crossNoticeEl) {
          const upLabel = String(entry.locked_upline_name || entry.locked_upline_cid || 'Cross-Line');
          crossNoticeEl.textContent = `🔒 क्रॉस-लाइन लॉक: यह नंबर पहले से अन्य टीम (${upLabel}) में जॉइन है। आप केवल फ़ॉलो-अप रिमार्क / कॉल / WhatsApp कर सकते हैं — इनका टारगेट व अचीवमेंट यहाँ से नहीं बदल सकता।`;
          crossNoticeEl.style.display = 'block';
        }
      } else if (crossNoticeEl) {
        crossNoticeEl.style.display = 'none';
      }
      if (nextDate) {
        const tom = new Date();
        tom.setDate(tom.getDate() + 1);
        nextDate.value = tom.toISOString().split('T')[0];
      }
      modal.style.removeProperty('display');
      modal.style.setProperty('display', 'flex', 'important');
      return;
    }
  }

  function openRemarkAndPlanModal(id, mobile) {
    openCallRemarkModalForContact(id, mobile);
  }

  function saveRemarkAndPlanSubmit(e, id) {
    if (e && e.preventDefault) e.preventDefault();
    const cleanId = String(id || '').trim();
    const remark = (document.getElementById('planRemarkInput')?.value || '').trim();
    const nextDate = document.getElementById('planNextDateInput')?.value || '';
    const productGoal = (document.getElementById('planProductGoalInput')?.value || '').trim();

    if (!remark) {
      alert('कृपया बातचीत का सार/रिमार्क दर्ज करें!');
      return;
    }

    const entries = getLocalDiaryEntries();
    const entry = entries.find(item => item.id === cleanId || sanitize10DigitMobile(item.mobile) === sanitize10DigitMobile(cleanId));
    if (entry) {
      if (!entry.activity_log) entry.activity_log = [];
      entry.activity_log.unshift({
        type: 'call_remark_plan',
        remark: remark,
        product_goal: productGoal,
        next_followup_date: nextDate,
        timestamp: new Date().toISOString()
      });
      if (nextDate) entry.next_followup_date = nextDate;
      if (productGoal) entry.product_goal = productGoal;
      entry.followup_done = true;

      saveLocalDiaryEntries(entries);
      syncDiaryToVaultAsync(entries);

      // Increment today's call counter & update score (mobile-scoped)
      const todayKey = getTodayIsoDateLocal();
      const countKey = getScopedDiaryKey('AI_DIARY_TODAY_COUNTS');
      let counts = JSON.parse(localStorage.getItem(countKey) || '{}');
      if (counts.date !== todayKey) counts = { date: todayKey, wa: 0, sms: 0, call: 0 };
      counts.call = (counts.call || 0) + 1;
      localStorage.setItem(countKey, JSON.stringify(counts));
      markMyTeamCloudDirty();

      // Push to Supabase survey if connected (Point 3)
      try {
        if (window.supabase && typeof window.supabase.createClient === "function" && entry.mobile) {
          const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
          client.from("surveys").update({
            updated_at: new Date().toISOString()
          }).eq("mobile", sanitize10DigitMobile(entry.mobile)).then(() => { }).catch(() => { });
        }
      } catch (_) { }
    }

    const modal = document.getElementById('remarkAndPlanModal');
    if (modal) modal.style.display = 'none';

    renderTodoPlanner();
    if (typeof renderDiaryFollowups === 'function') renderDiaryFollowups();
    if (typeof showToast === 'function') showToast('✅ रिमार्क व आगामी योजना सुरक्षित हुई! (+10 अंक)', 'success');
  }

  // To-Do Work Diary Renderer
  // Star / Pin Contacts State (mobile-scoped)
  function isContactStarred(id, mobile) {
    try {
      const stars = JSON.parse(localStorage.getItem(getScopedDiaryKey('AI_DIARY_STARRED_CONTACTS')) || '[]');
      const cleanId = String(id || '');
      const cleanMob = sanitize10DigitMobile(mobile);
      return stars.includes(cleanId) || (cleanMob && stars.includes(cleanMob));
    } catch (e) {
      return false;
    }
  }

  function toggleStarContact(id, mobile) {
    try {
      const starKey = getScopedDiaryKey('AI_DIARY_STARRED_CONTACTS');
      let stars = JSON.parse(localStorage.getItem(starKey) || '[]');
      const cleanId = String(id || '');
      const cleanMob = sanitize10DigitMobile(mobile);
      const key = cleanId || cleanMob;
      if (!key) return;

      const idx = stars.findIndex(s => s === cleanId || (cleanMob && s === cleanMob));
      if (idx > -1) {
        stars.splice(idx, 1);
        if (typeof showToast === 'function') showToast('⭐ अनपिन किया गया', 'info');
      } else {
        stars.push(key);
        if (typeof showToast === 'function') showToast('📌 संपर्क सबसे ऊपर पिन किया गया!', 'success');
        if ('vibrate' in navigator) {
          try { navigator.vibrate(12); } catch (_) { }
        }
      }
      localStorage.setItem(starKey, JSON.stringify(stars));
      markMyTeamCloudDirty();
      renderTodoPlanner();
      if (typeof renderDiaryFollowups === 'function') renderDiaryFollowups();
    } catch (e) { }
  }

  function renderTodoPlanner() {
    const countWaEl = document.getElementById('todoCountWa');
    const countSmsEl = document.getElementById('todoCountSms');
    const countCallEl = document.getElementById('todoCountCall');
    const countCallsEl2 = document.getElementById('todoCountCalls');
    const todayListEl = document.getElementById('todoTodayList');
    const historyListEl = document.getElementById('todoHistoryList');
    const todoListContainer = document.getElementById('diaryTodoList');

    // Read Today's Action Counts (mobile-scoped)
    const todayKey = getTodayIsoDateLocal();
    let counts = JSON.parse(localStorage.getItem(getScopedDiaryKey('AI_DIARY_TODAY_COUNTS')) || '{}');
    if (counts.date !== todayKey) {
      counts = { date: todayKey, wa: 0, sms: 0, call: 0 };
    }
    const waCount = Number(counts.wa || 0);
    const smsCount = Number(counts.sms || 0);
    const callCount = Number(counts.call || 0);

    if (countWaEl) countWaEl.textContent = waCount;
    if (countSmsEl) countSmsEl.textContent = smsCount;
    if (countCallEl) countCallEl.textContent = callCount;
    if (countCallsEl2) countCallsEl2.textContent = callCount;

    // Read custom tasks from AI_DIARY_TODO_TASKS (mobile-scoped)
    let customTasks = [];
    try {
      customTasks = JSON.parse(localStorage.getItem(getScopedDiaryKey('AI_DIARY_TODO_TASKS')) || '[]');
    } catch (_) { }

    const doneCount = customTasks.filter(t => t.completed).length;
    const planCount = customTasks.filter(t => !t.completed).length;
    const totalCount = customTasks.length;

    const countDoneEl = document.getElementById('todoCountDone');
    const countPlanEl = document.getElementById('todoCountPlan');
    const countTotalEl = document.getElementById('todoCountTotal');

    if (countDoneEl) countDoneEl.textContent = doneCount;
    if (countPlanEl) countPlanEl.textContent = planCount;
    if (countTotalEl) countTotalEl.textContent = totalCount;

    // Dynamic Live Score (0 - 100) toward Daily / Cycle / Month / Year ₹8,19,250 Mission
    renderTodoScoreMissionBoard(getLocalDiaryEntries(), waCount, smsCount, callCount, doneCount);

    // Render user tasks in #diaryTodoList
    if (todoListContainer) {
      if (customTasks.length === 0) {
        todoListContainer.innerHTML = `
          <div style="text-align:center; padding:20px; background:#ffffff; border:1.5px dashed #cbd5e1; border-radius:12px; color:#64748b; font-size:0.86rem; font-weight:700;">
            <div style="font-size:1.8rem; margin-bottom:4px;">📝</div>
            <span>आज का कोई नया कार्य नहीं जुड़ा है। ऊपर फ़ॉर्म में अपना कार्य लिखकर 'जोड़ें' दबाएं!</span>
          </div>
        `;
      } else {
        todoListContainer.innerHTML = customTasks.map(t => {
          const isDone = !!t.completed;
          const textStyle = isDone ? 'text-decoration:line-through; color:#94a3b8; font-weight:600;' : 'color:#0f172a; font-weight:800;';
          const bgStyle = isDone ? 'background:#f8fafc; border:1.5px solid #e2e8f0;' : 'background:#ffffff; border:1.5px solid #93c5fd; box-shadow:0 2px 8px rgba(0,0,0,0.03);';
          return `
            <div style="${bgStyle} border-radius:10px; padding:12px 14px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
              <div style="display:flex; align-items:center; gap:12px; flex:1; min-width:0; cursor:pointer;" onclick="window.AarogyamETailer.toggleTodoItemStatus('${t.id}')">
                <input type="checkbox" ${isDone ? 'checked' : ''} style="width:18px; height:18px; accent-color:#16a34a; cursor:pointer;" onclick="event.stopPropagation(); window.AarogyamETailer.toggleTodoItemStatus('${t.id}')">
                <div style="min-width:0;">
                  <span style="display:block; font-size:0.92rem; line-height:1.4; word-break:break-word; ${textStyle}">${t.text}</span>
                  <span style="font-size:0.70rem; color:#64748b;">${new Date(t.created_at || Date.now()).toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>
              <button type="button" onclick="window.AarogyamETailer.deleteTodoItem('${t.id}')" style="background:#fee2e2; color:#dc2626; border:1px solid #fca5a5; border-radius:6px; padding:6px 10px; font-size:0.78rem; font-weight:800; cursor:pointer; flex-shrink:0;" title="हटाएं">
                🗑️
              </button>
            </div>
          `;
        }).join('');
      }
    }

    const entries = getLocalDiaryEntries();

    // 1. Compile Today's Action Items
    const todayTasks = [];

    // Due Khata Payments from Diary and Bahi Khata Ledger
    const dueKhataMap = new Map();
    entries.forEach(e => {
      const d = Number(e.due_amount) || 0;
      if (d > 0) {
        dueKhataMap.set(sanitize10DigitMobile(e.mobile), {
          id: e.id,
          name: e.name,
          mobile: e.mobile,
          amount: d,
          place: e.place || 'स्थानीय',
          dueDate: e.due_date || 'शीघ्र'
        });
      }
    });

    try {
      const kbEntries = getKbEntries();
      const kbCustomerMap = new Map();
      kbEntries.forEach(k => {
        const mob = sanitize10DigitMobile(k.customer_mobile);
        if (!mob) return;
        if (!kbCustomerMap.has(mob)) {
          kbCustomerMap.set(mob, {
            name: k.customer_name || 'ग्राहक',
            place: k.customer_place || 'स्थानीय',
            balance: 0,
            lastDueDate: k.due_date || ''
          });
        }
        const item = kbCustomerMap.get(mob);
        const amt = Number(k.amount) || 0;
        if (k.tx_type === 'GAVE') item.balance += amt;
        else if (k.tx_type === 'GOT') item.balance -= amt;
        if (k.due_date && (!item.lastDueDate || k.due_date > item.lastDueDate)) item.lastDueDate = k.due_date;
      });

      kbCustomerMap.forEach((info, mob) => {
        if (info.balance > 0) {
          const existing = dueKhataMap.get(mob);
          if (!existing) {
            dueKhataMap.set(mob, {
              id: 'kb_' + mob,
              name: info.name,
              mobile: mob,
              amount: info.balance,
              place: info.place,
              dueDate: info.lastDueDate || 'शीघ्र'
            });
          } else {
            existing.amount = Math.max(existing.amount, info.balance);
          }
        }
      });
    } catch (_) { }

    // --- BOX 1: KHATABOOK DUES (उधारी वसूली व बही खाता - 15 per page with Filter & Search) ---
    const khataListEl = document.getElementById('todoKhataList');
    const dueKhataItems = [];
    dueKhataMap.forEach(d => {
      dueKhataItems.push(d);
    });
    // Sort highest due amount first
    dueKhataItems.sort((a, b) => b.amount - a.amount);

    let filteredKhata = [...dueKhataItems];
    if (todoKhataSearchQuery) {
      filteredKhata = filteredKhata.filter(d =>
        (d.name || '').toLowerCase().includes(todoKhataSearchQuery) ||
        (d.mobile || '').includes(todoKhataSearchQuery) ||
        (d.place || '').toLowerCase().includes(todoKhataSearchQuery)
      );
    }
    if (todoKhataFilterType === 'high') {
      filteredKhata = filteredKhata.filter(d => d.amount >= 5000);
    } else if (todoKhataFilterType === 'mid') {
      filteredKhata = filteredKhata.filter(d => d.amount >= 1000 && d.amount < 5000);
    } else if (todoKhataFilterType === 'low') {
      filteredKhata = filteredKhata.filter(d => d.amount < 1000);
    }

    if (khataListEl) {
      if (filteredKhata.length === 0) {
        khataListEl.innerHTML = `
          <div style="text-align:center; padding:18px; background:#fef2f2; border:1.5px dashed #fca5a5; border-radius:12px; color:#991b1b; font-size:0.88rem; font-weight:800;">
            ${dueKhataItems.length === 0 ? '🎉 शानदार! सभी हिसाब चुकता है। आज किसी से कोई उधारी नहीं लेनी है!' : '🔍 कोई खाता मैच नहीं हुआ। कृपया दूसरा नाम या नंबर सर्च करें।'}
          </div>
        `;
      } else {
        const totalKhataPages = Math.ceil(filteredKhata.length / todoKhataPageSize) || 1;
        if (todoKhataCurrentPage > totalKhataPages) todoKhataCurrentPage = totalKhataPages;
        if (todoKhataCurrentPage < 1) todoKhataCurrentPage = 1;
        const startIdx = (todoKhataCurrentPage - 1) * todoKhataPageSize;
        const pageKhataItems = filteredKhata.slice(startIdx, startIdx + todoKhataPageSize);

        const khataCardsHtml = pageKhataItems.map(d => {
          const kMob = sanitize10DigitMobile(d.mobile || '');
          return `
          <div style="background:#ffffff; border:2px solid #ef4444; border-radius:12px; padding:12px 14px; box-shadow:0 3px 10px rgba(220,38,38,0.06); margin-bottom:8px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
              <div style="flex:1; min-width:0;">
                <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                  <span style="font-size:0.72rem; background:#fee2e2; color:#dc2626; font-weight:900; padding:2px 8px; border-radius:6px; border:1px solid #fca5a5;">🔴 उधारी बाकी</span>
                  <span style="font-size:0.92rem; font-weight:900; color:#dc2626; background:#fef2f2; padding:2px 8px; border-radius:6px;">₹${d.amount.toLocaleString('hi-IN')} लेना है Dr</span>
                </div>
                <strong style="display:block; font-size:1.02rem; color:#0f172a; font-weight:900; margin-top:4px;">${d.name}</strong>
                <span style="font-size:0.80rem; color:#475569; font-weight:800;">📞 +91 ${d.mobile} • 📍 ${d.place} • वादा: ${d.dueDate}</span>
              </div>
              <button type="button" onclick="window.AarogyamETailer.openKhataForContact('${d.mobile}')" style="background:#be123c; color:#ffffff; border:none; padding:6px 10px; border-radius:8px; font-size:0.74rem; font-weight:800; cursor:pointer; flex-shrink:0;">
                📕 बही खाता
              </button>
            </div>
            ${buildUnifiedCardActionBar({
              contactId: 'kb_' + kMob,
              mobile: kMob,
              waJs: `window.AarogyamETailer.sendKbWhatsAppReminderForCustomer('${d.mobile}')`
            })}
          </div>
        `;
        }).join('');

        const khataPagination = buildTodoPaginationUI(todoKhataCurrentPage, totalKhataPages, filteredKhata.length, 'changeTodoKhataPage', '#dc2626', '#fff1f2');
        khataListEl.innerHTML = khataCardsHtml + khataPagination;
      }
    }

    // --- BOX 2: GENERAL FOLLOWUPS (Strict Survey/Consumer Only — Joined Team members live strictly in 2. Team Network To-Do!) ---
    const todoNetMobSet = new Set(
      ((window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getAllLoadedNetworkNodes === 'function')
        ? window.AarogyamTeamNetwork.getAllLoadedNetworkNodes()
        : []).map(n => sanitize10DigitMobile(n.member_mobile)).filter(m => m.length === 10)
    );
    const generalTasks = [];
    entries.forEach(e => {
      const eMobTodo = sanitize10DigitMobile(e && e.mobile);
      if (!e || e.is_network_member || e.is_side_diary || e.promoted_to_team || e.type === 'team' || (eMobTodo.length === 10 && todoNetMobSet.has(eMobTodo))) {
        return;
      }
      const cId = (e.id != null && String(e.id).trim() !== '') ? String(e.id).trim() : (sanitize10DigitMobile(e.mobile) || e.mobile || ('ct_' + Math.random().toString(36).substr(2, 6)));
      const isAutoship = (e.type === 'autoship' || e.is_autoship) && (Number(e.autoship_month) >= 5);
      const isToday = (e.next_followup_date === todayKey);
      const isDone = Boolean(e.followup_done);

      let badge = '⏳ पेंडिंग';
      let badgeBg = '#fef3c7';
      let badgeColor = '#b45309';
      let badgeBorder = '#fde047';

      if (isAutoship) {
        badge = '🎁 ऑटो कंज्यूमर मुफ़्त गिफ्ट';
        badgeBg = '#f3e8ff';
        badgeColor = '#7e22ce';
        badgeBorder = '#d8b4fe';
      } else if (isDone) {
        badge = '✅ कॉल संपन्न';
        badgeBg = '#dcfce7';
        badgeColor = '#15803d';
        badgeBorder = '#86efac';
      } else if (isToday) {
        badge = '🎯 आज शेड्यूल्ड';
        badgeBg = '#eff6ff';
        badgeColor = '#1d4ed8';
        badgeBorder = '#bfdbfe';
      }

      generalTasks.push({
        contactId: cId,
        contactType: e.type || 'customer',
        type: isAutoship ? 'autoship' : 'followup',
        followup_done: isDone,
        is_today: isToday,
        badge: badge,
        badgeBg: badgeBg,
        badgeColor: badgeColor,
        badgeBorder: badgeBorder,
        name: e.name || 'किसान साथी',
        mobile: e.mobile || '',
        place: e.place || 'स्थानीय',
        need: isAutoship ? `महीना ${e.autoship_month} पूरा` : (e.need || 'कृषि / उत्पाद'),
        target_amount: Number(e.target_amount) || 0,
        achieved_amount: Number(e.achieved_amount) || 0,
        target_start_date: e.target_start_date || '',
        target_end_date: e.target_end_date || '',
        target_dates_custom: Boolean(e.target_dates_custom),
        activity_log: Array.isArray(e.activity_log) ? e.activity_log : [],
        title: `${e.name} (📞 +91 ${e.mobile})`,
        sub: `${e.place || 'स्थानीय'} • ${e.need || 'कृषि / उत्पाद'}`
      });
    });

    let filteredGeneral = [...generalTasks];
    if (todoGeneralSearchQuery) {
      filteredGeneral = filteredGeneral.filter(t =>
        (t.name || '').toLowerCase().includes(todoGeneralSearchQuery) ||
        (t.mobile || '').includes(todoGeneralSearchQuery) ||
        (t.place || '').toLowerCase().includes(todoGeneralSearchQuery) ||
        (t.title || '').toLowerCase().includes(todoGeneralSearchQuery) ||
        (t.sub || '').toLowerCase().includes(todoGeneralSearchQuery) ||
        (t.badge || '').toLowerCase().includes(todoGeneralSearchQuery)
      );
    }
    if (todoGeneralFilterType === 'today') {
      filteredGeneral = filteredGeneral.filter(t => t.is_today || (t.badge && t.badge.includes('आज')));
    } else if (todoGeneralFilterType === 'pending') {
      filteredGeneral = filteredGeneral.filter(t => !t.followup_done);
    } else if (todoGeneralFilterType === 'done') {
      filteredGeneral = filteredGeneral.filter(t => t.followup_done);
    } else if (todoGeneralFilterType === 'farmer') {
      filteredGeneral = filteredGeneral.filter(t => t.contactType === 'customer' || (t.sub && (t.sub.includes('फसल') || t.sub.includes('कृषि'))));
    } else if (todoGeneralFilterType === 'team') {
      filteredGeneral = filteredGeneral.filter(t => t.contactType === 'team' || (t.sub && t.sub.includes('टीम')));
    } else if (todoGeneralFilterType === 'autoship') {
      filteredGeneral = filteredGeneral.filter(t => t.type === 'autoship');
    } else if (todoGeneralFilterType === 'target') {
      filteredGeneral = filteredGeneral.filter(t => Number(t.target_amount) > 0);
    }

    // STAR / PIN SORTING: Starred contacts always come first!
    filteredGeneral.sort((a, b) => {
      const aStar = isContactStarred(a.contactId, a.mobile) ? 1 : 0;
      const bStar = isContactStarred(b.contactId, b.mobile) ? 1 : 0;
      if (bStar !== aStar) return bStar - aStar;
      return 0;
    });

    if (todayListEl) {
      if (filteredGeneral.length === 0) {
        todayListEl.innerHTML = `
          <div style="text-align:center; padding:18px; background:#f0fdf4; border:1.5px dashed #86efac; border-radius:12px; color:#14532d; font-size:0.88rem; font-weight:800;">
            ${generalTasks.length === 0 ? '🎉 शानदार! आज का कोई सामान्य कॉल पेंडिंग नहीं है। नई डायरी एंट्री करें या आगे बढ़ें!' : '🔍 कोई फॉलो-अप मैच नहीं हुआ। कृपया दूसरा नाम या फ़िल्टर चुनें।'}
          </div>
        `;
      } else {
        const totalGenPages = Math.ceil(filteredGeneral.length / todoGeneralPageSize) || 1;
        if (todoGeneralCurrentPage > totalGenPages) todoGeneralCurrentPage = totalGenPages;
        if (todoGeneralCurrentPage < 1) todoGeneralCurrentPage = 1;
        const startIdx = (todoGeneralCurrentPage - 1) * todoGeneralPageSize;
        const pageGenItems = filteredGeneral.slice(startIdx, startIdx + todoGeneralPageSize);

        const genCardsHtml = pageGenItems.map(t => {
          const isStarred = isContactStarred(t.contactId, t.mobile);
          const initial = (t.name || 'क').trim().charAt(0);
          const logs = Array.isArray(t.activity_log) ? t.activity_log : [];
          const lastLog = logs.length > 0 ? logs[0] : null;
          const cleanNeed = formatNeedBadge(t.need);
          const tTargetAmt = Number(t.target_amount) || 0;
          const tAchievedAmt = Number(t.achieved_amount) || 0;
          const tRemainingAmt = Math.max(0, tTargetAmt - tAchievedAmt);
          const tPct = tTargetAmt > 0 ? Math.min(999, Math.round((tAchievedAmt / tTargetAmt) * 100)) : 0;
          const tEffDates = tTargetAmt > 0 ? getEffectiveTargetDates(t) : { startDate: '', endDate: '' };
          const tDaysInfo = tTargetAmt > 0 ? getTargetDaysRemainingInfo(tEffDates.endDate) : { badgeText: '' };
          const tStartFmt = tTargetAmt > 0 ? formatHindiTargetDate(tEffDates.startDate) : '';
          const tEndFmt = tTargetAmt > 0 ? formatHindiTargetDate(tEffDates.endDate) : '';
          const tPeriodLabel = (tStartFmt && tEndFmt) ? `${tStartFmt} से ${tEndFmt}` : (tEndFmt || tStartFmt || '');

          return `
          <div class="caller-contact-card" style="background:#ffffff; border:1.5px solid ${isStarred ? '#f59e0b' : '#cbd5e1'}; border-left:5px solid ${isStarred ? '#f59e0b' : '#16a34a'}; border-radius:14px; padding:12px 14px; box-shadow:0 3px 10px rgba(0,0,0,0.05); margin-bottom:10px;">
            <!-- Top: Avatar + Full Name + Full Mobile Number -->
            <div style="display:flex; align-items:flex-start; gap:12px; margin-bottom:8px;">
              <div style="width:44px; height:44px; border-radius:50%; background:${isStarred ? 'linear-gradient(135deg, #fef3c7, #fde047)' : 'linear-gradient(135deg, #eff6ff, #dbeafe)'}; color:${isStarred ? '#b45309' : '#1d4ed8'}; display:flex; align-items:center; justify-content:center; font-weight:900; font-size:1.15rem; flex-shrink:0; border:1.5px solid ${isStarred ? '#f59e0b' : '#93c5fd'}; box-shadow:0 2px 6px rgba(0,0,0,0.06);">
                ${isStarred ? '⭐' : initial}
              </div>
              <div style="flex:1; min-width:0;">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:3px;">
                  <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                    <strong style="font-size:1.02rem; color:#0f172a; font-weight:900; line-height:1.35; word-break:break-word;">${t.name}</strong>
                    ${isStarred ? '<span style="font-size:0.70rem; background:#fef3c7; color:#b45309; font-weight:900; padding:2px 7px; border-radius:6px; border:1px solid #fde047;">📌 PINNED</span>' : ''}
                    <span style="font-size:0.70rem; background:${t.badgeBg || '#f1f5f9'}; color:${t.badgeColor || '#0f172a'}; font-weight:800; padding:2px 7px; border-radius:6px; border:1px solid ${t.badgeBorder || '#cbd5e1'};">${t.badge}</span>
                  </div>
                  <button type="button" onclick="window.AarogyamETailer.toggleStarContact('${t.contactId || ''}', '${t.mobile || ''}')"
                    style="width:32px; height:32px; background:${isStarred ? '#fef3c7' : '#f8fafc'}; color:${isStarred ? '#d97706' : '#94a3b8'}; border:1.5px solid ${isStarred ? '#f59e0b' : '#cbd5e1'}; border-radius:8px; font-size:0.95rem; font-weight:900; display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0;"
                    title="${isStarred ? 'अनपिन करें' : 'पिन / स्टार करें'}">${isStarred ? '⭐' : '☆'}</button>
                </div>
                <div style="font-size:0.86rem; color:#334155; font-weight:800; margin-top:3px; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                  <span style="white-space:nowrap; color:#0f172a; font-weight:900;">📞 +91 ${t.mobile}</span>
                  <span style="color:#64748b; font-weight:700;">• 📍 ${t.place || 'स्थानीय'}</span>
                  ${cleanNeed ? `<span style="font-size:0.75rem; color:#15803d; background:#f0fdf4; border:1px solid #bbf7d0; padding:2px 7px; border-radius:6px; font-weight:800;">${cleanNeed}</span>` : ''}
                </div>
              </div>
            </div>

            ${tTargetAmt > 0 ? `
              <div style="background:#f8fafc; border:1px solid #dbeafe; border-radius:8px; padding:7px 10px; margin-bottom:8px; display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between; font-size:0.77rem;">
                <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
                  <span style="color:#0052cc; font-weight:900;">🎯 लक्ष्य: ₹${tTargetAmt.toLocaleString('hi-IN')}</span>
                  <span style="color:#15803d; font-weight:900;">🏆 प्राप्त: ₹${tAchievedAmt.toLocaleString('hi-IN')} (${tPct}%)</span>
                  <span style="color:${tRemainingAmt > 0 ? '#c2410c' : '#15803d'}; font-weight:900;">⏳ बाकी: ₹${tRemainingAmt.toLocaleString('hi-IN')}</span>
                </div>
                <span style="color:#475569; font-weight:700; font-size:0.72rem;">${tPeriodLabel ? `📅 ${tPeriodLabel}` : ''}${tDaysInfo.badgeText ? ` (${tDaysInfo.badgeText})` : ''}</span>
              </div>
            ` : ''}

            <!-- Recent activity/remark preview if present -->
            ${lastLog ? `
              <div style="background:#f8fafc; border:1px solid #e2e8f0; border-left:3px solid #0052cc; border-radius:6px; padding:6px 10px; margin-bottom:10px; font-size:0.78rem; color:#334155; line-height:1.35;">
                <span style="font-weight:900; color:#0f172a;">📜 हालिया बातचीत:</span> ${lastLog.remark || 'कॉल / संपर्क गतिविधि'}
                <span style="font-size:0.70rem; color:#64748b; margin-left:4px; font-weight:700;">(${new Date(lastLog.timestamp || Date.now()).toLocaleDateString('hi-IN')})</span>
              </div>
            ` : ''}

            <!-- Bottom: Unified Single-Line 4-Button Bar -->
            ${buildUnifiedCardActionBar({
              contactId: t.contactId || '',
              mobile: t.mobile || '',
              historyCount: logs.length,
              waJs: tTargetAmt > 0
                ? `window.AarogyamETailer.shareTargetForContactOnWhatsApp('${t.contactId || ''}', '${t.mobile || ''}')`
                : `window.AarogyamETailer.openUnifiedCardWhatsApp('${t.contactId || ''}', '${t.mobile || ''}')`
            })}
          </div>
        `;
        }).join('');

        const genPagination = buildTodoPaginationUI(todoGeneralCurrentPage, totalGenPages, filteredGeneral.length, 'changeTodoGeneralPage', '#16a34a', '#dcfce7');
        todayListEl.innerHTML = genCardsHtml + genPagination;
      }
    }

    // 2. Compile Activity History
    const historyItems = [];
    entries.forEach(e => {
      if (e.activity_log && Array.isArray(e.activity_log)) {
        e.activity_log.forEach(log => {
          historyItems.push({
            name: e.name,
            mobile: e.mobile,
            type: log.type || 'call',
            remark: log.remark,
            target_amount: log.target_amount || e.target_amount || 0,
            achieved_amount: log.achieved_amount || e.achieved_amount || 0,
            rawTime: log.timestamp || new Date().toISOString(),
            time: new Date(log.timestamp || Date.now()).toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' }),
            date: new Date(log.timestamp || Date.now()).toLocaleDateString('hi-IN')
          });
        });
      }
    });

    if (historyListEl) {
      if (historyItems.length === 0) {
        historyListEl.innerHTML = `
          <div style="text-align:center; padding:20px; background:#f8fafc; border:1.5px dashed #cbd5e1; border-radius:12px; color:#64748b; font-size:0.86rem; font-weight:700;">
            <div style="font-size:1.8rem; margin-bottom:4px;">📑</div>
            <span>अभी कोई हालिया कॉल, WhatsApp या संदेश हिस्ट्री नहीं है। ऊपर दिए गए संपर्कों पर कॉल या WhatsApp करें!</span>
          </div>
        `;
      } else {
        // Sort newest first
        historyItems.sort((a, b) => new Date(b.rawTime || 0) - new Date(a.rawTime || 0));

        // Compressed 15-per-page Pagination
        let filteredHistory = [...historyItems];
        if (todoHistorySearchQuery) {
          filteredHistory = filteredHistory.filter(h =>
            (h.name || '').toLowerCase().includes(todoHistorySearchQuery) ||
            (h.mobile || '').includes(todoHistorySearchQuery) ||
            (h.remark || '').toLowerCase().includes(todoHistorySearchQuery)
          );
        }
        if (todoHistoryFilterType === 'call') {
          filteredHistory = filteredHistory.filter(h => h.type.includes('call') || h.type.includes('not_received') || h.type.includes('switched_off'));
        } else if (todoHistoryFilterType === 'wa') {
          filteredHistory = filteredHistory.filter(h => h.type.includes('whatsapp'));
        } else if (todoHistoryFilterType === 'sms') {
          filteredHistory = filteredHistory.filter(h => h.type.includes('sms'));
        } else if (todoHistoryFilterType === 'target') {
          filteredHistory = filteredHistory.filter(h => (h.target_amount > 0 || h.achieved_amount > 0));
        }

        const totalHistPages = Math.ceil(filteredHistory.length / todoHistoryPageSize) || 1;
        if (todoHistoryCurrentPage > totalHistPages) todoHistoryCurrentPage = totalHistPages;
        if (todoHistoryCurrentPage < 1) todoHistoryCurrentPage = 1;
        const startIdx = (todoHistoryCurrentPage - 1) * todoHistoryPageSize;
        const pageItems = filteredHistory.slice(startIdx, startIdx + todoHistoryPageSize);

        const cardsHtml = pageItems.map(h => {
          let badge = '📞 कॉल';
          let badgeColor = '#d97706';
          let badgeBg = '#fef3c7';
          if (h.type.includes('whatsapp')) {
            badge = '💬 WhatsApp';
            badgeColor = '#16a34a';
            badgeBg = '#dcfce7';
          } else if (h.type.includes('sms')) {
            badge = '📱 SMS';
            badgeColor = '#0284c7';
            badgeBg = '#e0f2fe';
          } else if (h.type.includes('not_received')) {
            badge = '📵 नहीं उठाया';
            badgeColor = '#dc2626';
            badgeBg = '#fee2e2';
          } else if (h.type.includes('switched_off')) {
            badge = '📴 स्विच ऑफ';
            badgeColor = '#9a3412';
            badgeBg = '#ffedd5';
          }

          let targetBadgeHtml = '';
          if (h.target_amount > 0 || h.achieved_amount > 0) {
            targetBadgeHtml = `
              <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;">
                ${h.target_amount > 0 ? `<span style="background:#f0fdf4; color:#15803d; font-size:0.75rem; font-weight:900; padding:2px 8px; border-radius:6px; border:1px solid #bbf7d0;">🎯 टारगेट: ₹${Number(h.target_amount).toLocaleString('hi-IN')}</span>` : ''}
                ${h.achieved_amount > 0 ? `<span style="background:#eff6ff; color:#0284c7; font-size:0.75rem; font-weight:900; padding:2px 8px; border-radius:6px; border:1px solid #bfdbfe;">🏆 प्राप्त: ₹${Number(h.achieved_amount).toLocaleString('hi-IN')}</span>` : ''}
              </div>
            `;
          }

          return `
            <div style="background:#ffffff; border:1.5px solid #cbd5e1; border-left:4px solid ${badgeColor}; border-radius:10px; padding:10px 12px; margin-bottom:8px; box-shadow:0 2px 6px rgba(0,0,0,0.03);">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; flex-wrap:wrap;">
                <div>
                  <span style="background:${badgeBg}; color:${badgeColor}; font-size:0.72rem; font-weight:900; padding:2px 8px; border-radius:6px; display:inline-block; margin-bottom:3px;">${badge}</span>
                  <strong style="color:#0f172a; font-size:0.92rem; display:block;">${h.name}</strong>
                  <span style="font-size:0.78rem; color:#475569; font-weight:700;">📞 +91 ${h.mobile}</span>
                </div>
                <span style="font-size:0.72rem; color:#64748b; font-weight:800; background:#f1f5f9; padding:3px 6px; border-radius:4px;">${h.date} • ${h.time}</span>
              </div>
              <div style="font-size:0.84rem; color:#1e293b; font-weight:700; margin-top:6px; background:#f8fafc; padding:6px 8px; border-radius:6px; border:1px solid #e2e8f0; line-height:1.4;">
                ${h.remark || 'संपर्क संपन्न'}
              </div>
              ${targetBadgeHtml}
            </div>
          `;
        }).join('');

        const paginationControls = buildTodoPaginationUI(todoHistoryCurrentPage, totalHistPages, filteredHistory.length, 'changeTodoHistoryPage', '#1d4ed8', '#eff6ff');

        historyListEl.innerHTML = `
          <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:10px 14px; margin-bottom:12px; display:flex; justify-content:space-around; align-items:center; text-align:center;">
            <div>
              <span style="font-size:0.75rem; color:#475569; font-weight:800; display:block;">💬 WhatsApp</span>
              <strong style="font-size:1.15rem; color:#16a34a; font-weight:900;">${waCount} भेजे</strong>
            </div>
            <div style="width:1.5px; height:28px; background:#cbd5e1;"></div>
            <div>
              <span style="font-size:0.75rem; color:#475569; font-weight:800; display:block;">📱 SMS</span>
              <strong style="font-size:1.15rem; color:#0284c7; font-weight:900;">${smsCount} भेजे</strong>
            </div>
            <div style="width:1.5px; height:28px; background:#cbd5e1;"></div>
            <div>
              <span style="font-size:0.75rem; color:#475569; font-weight:800; display:block;">📞 कॉल्स</span>
              <strong style="font-size:1.15rem; color:#d97706; font-weight:900;">${callCount} किए</strong>
            </div>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span style="font-size:0.82rem; font-weight:900; color:#0f172a;">📜 एक्टिविटी हिस्ट्री (कुल ${historyItems.length} रिकॉर्ड):</span>
          </div>
          ${cardsHtml}
          ${paginationControls}
        `;
      }
    }
  }

  let activeMissionScorePeriod = 'daily'; // 'daily' | 'cycle' | 'month' | 'year'

  function switchMissionScorePeriod(p) {
    activeMissionScorePeriod = ['daily', 'cycle', 'month', 'year'].includes(p) ? p : 'daily';
    document.querySelectorAll('.todo-score-period-btn').forEach(btn => {
      const act = btn.getAttribute('data-period') === activeMissionScorePeriod;
      btn.style.background = act ? '#0284c7' : 'transparent';
      btn.style.color = act ? '#ffffff' : '#0f172a';
      btn.style.fontWeight = act ? '800' : '700';
    });
    renderTodoPlanner();
  }

  function toggleMissionGoalSettings(forceOpen) {
    const box = document.getElementById('todoMissionGoalsForm');
    if (!box) return;
    const showNow = typeof forceOpen === 'boolean' ? forceOpen : (box.style.display === 'none' || !box.style.display);
    box.style.display = showNow ? 'block' : 'none';
    if (showNow) {
      const g = getLocalMissionGoals();
      const cEl = document.getElementById('goalCycleTargetInp');
      const caEl = document.getElementById('goalDailyCallInp');
      const waEl = document.getElementById('goalDailyWaInp');
      const smEl = document.getElementById('goalDailySmsInp');
      const enEl = document.getElementById('goalDailyEntryInp');
      if (cEl) cEl.value = g.cycleTarget;
      if (caEl) caEl.value = g.dailyCall;
      if (waEl) waEl.value = g.dailyWa;
      if (smEl) smEl.value = g.dailySms;
      if (enEl) enEl.value = g.dailyEntry;
    }
  }

  function saveLocalMissionGoals() {
    const goals = {
      cycleTarget: Math.max(1000, Number(document.getElementById('goalCycleTargetInp')?.value || 819250) || 819250),
      dailyCall: Math.max(1, Number(document.getElementById('goalDailyCallInp')?.value || 10) || 10),
      dailyWa: Math.max(1, Number(document.getElementById('goalDailyWaInp')?.value || 20) || 20),
      dailySms: Math.max(1, Number(document.getElementById('goalDailySmsInp')?.value || 5) || 5),
      dailyEntry: Math.max(1, Number(document.getElementById('goalDailyEntryInp')?.value || 2) || 2)
    };
    try { localStorage.setItem(getScopedDiaryKey('AI_LOCAL_MISSION_GOALS'), JSON.stringify(goals)); } catch (_) { }
    toggleMissionGoalSettings(false);
    renderTodoPlanner();
    if (typeof showToast === 'function') showToast('✅ दैनिक व ₹8,19,250 साइकिल लक्ष्य सहेजे गए!', 'success');
  }

  function logQuickTodayBusiness() {
    const amtStr = prompt('आज का कितना बिज़नेस / क्लोज़िंग राशि (₹) जोड़ें?', '5000');
    if (amtStr === null) return;
    const amt = Math.max(0, Number(String(amtStr).replace(/[^0-9.]/g, '')) || 0);
    if (amt <= 0) return;
    recordLocalActivityForDate(getTodayIsoDateLocal(), 'biz', amt);
    renderTodoPlanner();
    if (typeof showToast === 'function') showToast(`💰 आज के मिशन में ₹${amt.toLocaleString('hi-IN')} जुड़ा!`, 'success');
  }

  function computeHorizonPeriodRange() {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    const pad = (n) => String(n).padStart(2, '0');
    const todayKey = `${y}-${pad(m)}-${pad(d)}`;
    const monthPrefix = `${y}-${pad(m)}`;
    const isFirstHalf = d <= 15;
    const lastDay = new Date(y, m, 0).getDate();
    const cycleStart = `${monthPrefix}-${isFirstHalf ? '01' : '16'}`;
    const cycleEnd = `${monthPrefix}-${isFirstHalf ? '15' : pad(lastDay)}`;
    const fyStartYear = m >= 4 ? y : (y - 1);
    const fyStart = `${fyStartYear}-04-01`;
    const fyEnd = `${fyStartYear + 1}-03-31`;
    return { todayKey, monthPrefix, cycleStart, cycleEnd, fyStart, fyEnd, lastDay, isFirstHalf, daysInCycle: isFirstHalf ? 15 : (lastDay - 15), daysInMonth: lastDay };
  }

  function renderTodoScoreMissionBoard(entries, todayWa, todaySms, todayCall, doneCustomTasks) {
    const goals = getLocalMissionGoals();
    const r = computeHorizonPeriodRange();
    const log = loadLocalDailyActivityLog();
    // Keep today's log synced at least with live AI_DIARY_TODAY_COUNTS
    if (!log[r.todayKey]) log[r.todayKey] = { call: 0, wa: 0, sms: 0, entry: 0, biz: 0 };
    log[r.todayKey].call = Math.max(Number(log[r.todayKey].call) || 0, todayCall);
    log[r.todayKey].wa = Math.max(Number(log[r.todayKey].wa) || 0, todayWa);
    log[r.todayKey].sms = Math.max(Number(log[r.todayKey].sms) || 0, todaySms);

    // Aggregate recorded new entries + past activity_log from saved diary entries per date range
    const countDateBuckets = (dateFilterFn) => {
      const agg = { call: 0, wa: 0, sms: 0, entry: 0, biz: 0 };
      Object.keys(log).forEach(dk => {
        if (!dateFilterFn(dk)) return;
        const row = log[dk] || {};
        agg.call += Number(row.call) || 0;
        agg.wa += Number(row.wa) || 0;
        agg.sms += Number(row.sms) || 0;
        agg.entry += Number(row.entry) || 0;
        agg.biz += Number(row.biz) || 0;
      });
      // Supplement entry count directly from created_at dates when local log wasn't yet seeded
      let diaryAddedCount = 0;
      (Array.isArray(entries) ? entries : []).forEach(e => {
        const cDate = String(e?.created_at || '').split('T')[0];
        if (cDate && dateFilterFn(cDate)) diaryAddedCount++;
      });
      agg.entry = Math.max(agg.entry, diaryAddedCount);
      return agg;
    };

    const u = getUnifiedRadarMetrics(entries);
    const liveCycleBiz = Math.max(0, Number(u.totalAchieved) || 0);
    let closedRows = [];
    try { closedRows = JSON.parse(localStorage.getItem('AI_FY_QUARTER_CLOSINGS_' + getUserMobile()) || '[]') || []; } catch (_) { }
    const monthClosedBiz = closedRows.filter(c => String(c.cycle_key || '').startsWith(r.monthPrefix)).reduce((s, c) => s + (Number(c.final_achieved_amount) || 0), 0);
    const fyClosedBiz = closedRows.filter(c => {
      const dt = String(c.target_start_date || c.closing_date || '').split('T')[0];
      return dt >= r.fyStart && dt <= r.fyEnd;
    }).reduce((s, c) => s + (Number(c.final_achieved_amount) || 0), 0);

    const calcMetricsFor = (period) => {
      if (period === 'cycle') {
        const a = countDateBuckets(dk => dk >= r.cycleStart && dk <= r.cycleEnd);
        const days = r.daysInCycle;
        const bizAch = Math.max(liveCycleBiz, a.biz);
        return {
          title: `🔄 चालू साइकिल (${r.isFirstHalf ? '1–15' : '16–' + r.lastDay})`,
          call: a.call, callGoal: goals.dailyCall * days,
          wa: a.wa, waGoal: goals.dailyWa * days,
          sms: a.sms, smsGoal: goals.dailySms * days,
          entry: a.entry, entryGoal: goals.dailyEntry * days,
          biz: bizAch, bizGoal: goals.cycleTarget
        };
      }
      if (period === 'month') {
        const a = countDateBuckets(dk => dk.startsWith(r.monthPrefix));
        const days = r.daysInMonth;
        const bizAch = Math.max(monthClosedBiz + liveCycleBiz, a.biz);
        return {
          title: `🗓️ पूरा महीना (${r.monthPrefix})`,
          call: a.call, callGoal: goals.dailyCall * days,
          wa: a.wa, waGoal: goals.dailyWa * days,
          sms: a.sms, smsGoal: goals.dailySms * days,
          entry: a.entry, entryGoal: goals.dailyEntry * days,
          biz: bizAch, bizGoal: goals.cycleTarget * 2
        };
      }
      if (period === 'year') {
        const a = countDateBuckets(dk => dk >= r.fyStart && dk <= r.fyEnd);
        const bizAch = Math.max(fyClosedBiz + liveCycleBiz, a.biz);
        return {
          title: `🏆 वार्षिक लक्ष्य (${r.fyStart.slice(0, 4)}–${r.fyEnd.slice(2, 4)})`,
          call: a.call, callGoal: goals.dailyCall * 365,
          wa: a.wa, waGoal: goals.dailyWa * 365,
          sms: a.sms, smsGoal: goals.dailySms * 365,
          entry: a.entry, entryGoal: goals.dailyEntry * 365,
          biz: bizAch, bizGoal: goals.cycleTarget * 24
        };
      }
      const a = countDateBuckets(dk => dk === r.todayKey);
      const dailyBizGoal = Math.round(goals.cycleTarget / 15);
      return {
        title: `📅 आज का मिशन (${r.todayKey})`,
        call: a.call, callGoal: goals.dailyCall,
        wa: a.wa, waGoal: goals.dailyWa,
        sms: a.sms, smsGoal: goals.dailySms,
        entry: a.entry, entryGoal: goals.dailyEntry,
        biz: Math.max(a.biz, liveCycleBiz > 0 ? Math.min(dailyBizGoal, Math.round(liveCycleBiz / 15)) : 0),
        bizGoal: dailyBizGoal,
        rawDailyBiz: a.biz
      };
    };

    const scoreForMetrics = (m) => {
      const pCall = Math.min(1, m.call / Math.max(1, m.callGoal)) * 25;
      const pWa = Math.min(1, m.wa / Math.max(1, m.waGoal)) * 25;
      const pSms = Math.min(1, m.sms / Math.max(1, m.smsGoal)) * 10;
      const pEnt = Math.min(1, m.entry / Math.max(1, m.entryGoal)) * 15;
      const pBiz = Math.min(1, m.biz / Math.max(1, m.bizGoal)) * 25;
      return Math.min(100, Math.round(pCall + pWa + pSms + pEnt + pBiz));
    };

    const dailyM = calcMetricsFor('daily');
    const dailyScore = scoreForMetrics(dailyM);
    const activeM = calcMetricsFor(activeMissionScorePeriod);
    const activeScore = scoreForMetrics(activeM);

    // Update top hero score (#dynamicScoreVal shows active horizon score cleanly, default Daily!)
    const scoreValEl = document.getElementById('dynamicScoreVal');
    if (scoreValEl) scoreValEl.textContent = activeScore;

    // Calculate consecutive daily streak (>= 40 pts or >= 1 action/day)
    let streakDays = 0;
    const cursor = new Date();
    for (let i = 0; i < 60; i++) {
      const dk = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
      const row = log[dk];
      const hasAct = row && ((Number(row.call) || 0) + (Number(row.wa) || 0) + (Number(row.sms) || 0) + (Number(row.entry) || 0) + (Number(row.biz) || 0)) > 0;
      if (hasAct) {
        streakDays++;
        cursor.setDate(cursor.getDate() - 1);
      } else if (i === 0) {
        // Check yesterday if today hasn't started yet
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
    const streakEl = document.getElementById('todoStreakBadge');
    if (streakEl) streakEl.textContent = `🔥 ${streakDays} दिन स्ट्रीक`;

    const mount = document.getElementById('todoMissionBreakdownMount');
    if (!mount) return;

    const mkBarRow = (icon, lbl, cur, tgt, ptsMax, color, isRs) => {
      const pct = Math.min(100, Math.round((cur / Math.max(1, tgt)) * 100));
      const earnedPts = Math.round((Math.min(1, cur / Math.max(1, tgt))) * ptsMax);
      const valTxt = isRs ? `₹${Math.round(cur).toLocaleString('hi-IN')} / ₹${Math.round(tgt).toLocaleString('hi-IN')}` : `${cur} / ${tgt}`;
      const done = cur >= tgt;
      return `
        <div style="background:#f8fafc;border:1px solid ${done ? '#86efac' : '#e2e8f0'};border-radius:8px;padding:7px 9px;margin-bottom:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.76rem;font-weight:700;color:#0f172a;margin-bottom:4px;">
            <span>${done ? '✅' : icon} ${lbl} <span style="color:#475569;">(${valTxt})</span></span>
            <span style="color:${color};font-weight:800;">+${earnedPts}/${ptsMax} अंक (${pct}%)</span>
          </div>
          <div style="background:#e2e8f0;height:7px;border-radius:6px;overflow:hidden;">
            <div style="width:${pct}%;height:100%;background:${done ? '#16a34a' : color};border-radius:6px;transition:width 0.3s ease;"></div>
          </div>
        </div>
      `;
    };

    const bizRem = Math.max(0, activeM.bizGoal - activeM.biz);
    mount.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
        <span style="font-size:0.80rem;font-weight:800;color:#0f172a;">${activeM.title}</span>
        <span style="font-size:0.74rem;font-weight:700;color:#b45309;">⏳ लक्ष्य शेष: ₹${Math.round(bizRem).toLocaleString('hi-IN')}</span>
      </div>
      ${mkBarRow('📞', 'कॉल मिशन', activeM.call, activeM.callGoal, 25, '#d97706', false)}
      ${mkBarRow('💬', 'WhatsApp मिशन', activeM.wa, activeM.waGoal, 25, '#16a34a', false)}
      ${mkBarRow('📱', 'SMS मिशन', activeM.sms, activeM.smsGoal, 10, '#0284c7', false)}
      ${mkBarRow('✍️', 'नई एंट्री मिशन', activeM.entry, activeM.entryGoal, 15, '#7c3aed', false)}
      ${mkBarRow('💰', 'बिज़नेस लक्ष्य', activeM.biz, activeM.bizGoal, 25, '#0052cc', true)}
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
        <button type="button" onclick="window.AarogyamETailer.logQuickTodayBusiness()"
          style="flex:1;min-width:140px;background:#0284c7;color:#ffffff;border:none;padding:7px 10px;border-radius:8px;font-size:0.76rem;font-weight:700;cursor:pointer;">
          💰 आज का बिज़नेस जोड़ें
        </button>
        <div style="font-size:0.72rem;font-weight:700;color:#475569;display:flex;align-items:center;">
          💡 आज का स्कोर: <strong style="color:#0052cc;margin-left:3px;">${dailyScore}/100</strong>
        </div>
      </div>
    `;
  }

  function handleTodoSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (typeof window.isUserLoggedIn === 'function' && !window.isUserLoggedIn()) {
      if (typeof window.openGuestLoginModal === 'function') {
        window.openGuestLoginModal(() => handleTodoSubmit(), { reason: 'To-Do कार्य जोड़ने के लिए कृपया अपना नाम व मोबाइल नंबर दर्ज करें।' });
      }
      return;
    }
    const input = document.getElementById('todoTaskInput');
    if (!input) return;
    const val = (input.value || '').trim();
    if (!val) return;
    const todoKey = getScopedDiaryKey('AI_DIARY_TODO_TASKS');
    let tasks = [];
    try { tasks = JSON.parse(localStorage.getItem(todoKey) || '[]'); } catch (_) { }
    tasks.unshift({
      id: 'todo_' + Date.now(),
      text: val,
      completed: false,
      created_at: new Date().toISOString()
    });
    localStorage.setItem(todoKey, JSON.stringify(tasks));
    markMyTeamCloudDirty();
    input.value = '';
    renderTodoPlanner();

    if (window.AarogyamTeamSecurity && typeof window.AarogyamTeamSecurity.checkFirstTimeOptInPrompt === 'function') {
      setTimeout(() => {
        window.AarogyamTeamSecurity.checkFirstTimeOptInPrompt();
      }, 500);
    }
  }

  function toggleTodoItemStatus(id) {
    const todoKey = getScopedDiaryKey('AI_DIARY_TODO_TASKS');
    let tasks = [];
    try { tasks = JSON.parse(localStorage.getItem(todoKey) || '[]'); } catch (_) { }
    const task = tasks.find(t => t.id === id);
    if (task) {
      task.completed = !task.completed;
      localStorage.setItem(todoKey, JSON.stringify(tasks));
      markMyTeamCloudDirty();
      renderTodoPlanner();
    }
  }

  function deleteTodoItem(id) {
    const todoKey = getScopedDiaryKey('AI_DIARY_TODO_TASKS');
    let tasks = [];
    try { tasks = JSON.parse(localStorage.getItem(todoKey) || '[]'); } catch (_) { }
    tasks = tasks.filter(t => t.id !== id);
    localStorage.setItem(todoKey, JSON.stringify(tasks));
    markMyTeamCloudDirty();
    renderTodoPlanner();
  }

  // Autoship 6th Month Free Loyalty Radar Renderer
  function renderAutoshipTracker() {
    const listEl = document.getElementById('autoshipTrackerCardsList');
    if (!listEl) return;

    const entries = getLocalDiaryEntries();
    const autoshipEntries = entries.filter(e => e.type === 'autoship' || e.is_autoship === true);

    if (autoshipEntries.length === 0) {
      listEl.innerHTML = `
        <div style="text-align:center; padding:24px; background:#091322; border:1px solid #1e3a8a; border-radius:12px; color:#94a3b8;">
          <div style="font-size:1.8rem; margin-bottom:6px;">🎁</div>
          <strong style="color:#cbd5e1; font-size:0.92rem; display:block;">कोई ऑटो कंज्यूमर (AC) दर्ज नहीं है</strong>
          <span style="font-size:0.76rem;">सरल एंट्री में 'ऑटो कंज्यूमर (AC)' चुनकर जोड़ें और 6-महीने का लॉयल्टी प्लान ट्रैक करें।</span>
        </div>
      `;
      return;
    }

    listEl.innerHTML = autoshipEntries.map(e => {
      const currentMonth = Number(e.autoship_month) || 1;
      const isFreeUnlocked = currentMonth >= 6;
      const isNextFree = currentMonth === 5;
      const freeGift = e.autoship_free_gift || 'Stimrich (1L) + Bio99';
      const avgAmt = e.autoship_order || 2000;

      // 6-step progress bubbles
      let stepsHtml = '';
      for (let m = 1; m <= 6; m++) {
        const isDone = m < currentMonth;
        const isCurrent = m === currentMonth;
        const color = isCurrent ? '#facc15' : (isDone ? '#10b981' : '#334155');
        const icon = m === 6 ? '🎁' : `M${m}`;
        stepsHtml += `
          <div style="display:flex; flex-direction:column; align-items:center; gap:2px; flex:1;">
            <div style="width:28px; height:28px; border-radius:50%; background:${color}; color:${isCurrent || isDone ? '#000' : '#94a3b8'}; font-weight:900; font-size:0.72rem; display:flex; align-items:center; justify-content:center; box-shadow:${isCurrent ? '0 0 10px #facc15' : 'none'};">
              ${icon}
            </div>
            <span style="font-size:0.65rem; color:${isCurrent ? '#facc15' : '#94a3b8'}; font-weight:${isCurrent ? '800' : '400'};">माह ${m}</span>
          </div>
        `;
      }

      return `
        <div style="background:#091322; border:1.5px solid ${isFreeUnlocked ? '#10b981' : (isNextFree ? '#f59e0b' : '#1e3a8a')}; border-radius:12px; padding:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
            <div>
              <strong style="color:#ffffff; font-size:1.0rem; display:block;">${e.name} (${e.mobile})</strong>
              <span style="font-size:0.76rem; color:#94a3b8;">${e.place || 'गाँव'} • औसत मासिक ऑर्डर: ₹${avgAmt}</span>
            </div>
            <div>
              ${isFreeUnlocked
          ? '<span style="background:#10b981; color:#000; font-weight:900; font-size:0.74rem; padding:3px 10px; border-radius:12px;">🎉 100% मुफ़्त गिफ्ट अनलॉक!</span>'
          : (isNextFree
            ? '<span style="background:#f59e0b; color:#000; font-weight:900; font-size:0.74rem; padding:3px 10px; border-radius:12px;">⚡ अगले माह मुफ़्त गिफ्ट!</span>'
            : `<span style="background:#1e3a8a; color:#93c5fd; font-weight:800; font-size:0.74rem; padding:3px 10px; border-radius:12px;">महीना ${currentMonth}/6</span>`
          )}
            </div>
          </div>

          <div style="display:flex; align-items:center; justify-content:space-between; gap:4px; margin:12px 0; background:#040810; padding:10px 8px; border-radius:10px;">
            ${stepsHtml}
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-top:10px;">
            <div style="font-size:0.78rem; color:#cbd5e1;">
              🎁 मुफ़्त गिफ्ट: <strong style="color:#facc15;">${freeGift}</strong>
            </div>
            <button type="button" onclick="window.AarogyamETailer.openEditCategoryModal('${e.id}')" class="admin-btn" style="background:#1e293b; color:#cbd5e1; border:1px solid #475569; padding:4px 10px; border-radius:8px; font-size:0.74rem; cursor:pointer;">
              ✏️ एडिट
            </button>
          </div>
          ${buildUnifiedCardActionBar({
            contactId: e.id,
            mobile: e.mobile || '',
            historyCount: Array.isArray(e.activity_log) ? e.activity_log.length : 0,
            waJs: `window.AarogyamETailer.sendAutoshipFreeAlert('${e.id}')`
          })}
        </div>
      `;
    }).join('');
  }

  function sendAutoshipFreeAlert(id) {
    const entries = getLocalDiaryEntries();
    const e = entries.find(item => item.id === id);
    if (!e) return;

    const sName = getUserDisplayName();
    const sMob = getUserMobile();
    const currentMonth = Number(e.autoship_month) || 1;
    const freeGift = e.autoship_free_gift || 'Stimrich (1L) + Bio99';

    let msg = '';
    if (currentMonth >= 6) {
      msg = `*आरोग्यम इंडिया — बधाई संदेश (100% मुफ़्त गिफ्ट)* 🎁\n\nनमस्ते *${e.name}* जी! 🙏\n\nआपने लगातार 5 महीने आरोग्यम के जैविक उत्पादों का उपयोग कर अपने खेत व स्वास्थ्य को समृद्ध बनाया है।\n\n🎉 *आपके 6-महीने ऑटोशिप प्लान का मुफ़्त गिफ्ट अनलॉक हो चुका है:*\n👉 *${freeGift}* (100% FREE)\n\nकृपया अपना मुफ़्त गिफ्ट व इस महीने का ऑर्डर कन्फर्म करने हेतु संपर्क करें:\n— *${sName}* (${sMob})`;
    } else if (currentMonth === 5) {
      msg = `*आरोग्यम इंडिया — ऑटोशिप अलर्ट* 🎁\n\nनमस्ते *${e.name}* जी! 🙏\n\nबधाई हो! आपके 5 महीने के ऑर्डर्स पूरे हो चुके हैं। अगले महीने आपको *${freeGift}* 100% मुफ़्त मिलने वाला है!\n\nलगातार जुड़े रहने के लिए धन्यवाद!\n— *${sName}* (${sMob})`;
    } else {
      msg = `*आरोग्यम इंडिया — 6-महीने ऑटोशिप लॉयल्टी प्लान* 🎁\n\nनमस्ते *${e.name}* जी! 🙏\n\nआपके 6-महीने ऑटोशिप प्लान का महीना ${currentMonth} सफलतापूर्वक चल रहा है। 5 महीने पूरे होते ही 6वें महीने आपको *${freeGift}* मुफ़्त मिलेगा!\n\n— *${sName}* (${sMob})`;
    }

    // Increment WA counter (mobile-scoped)
    const countKey = getScopedDiaryKey('AI_DIARY_TODAY_COUNTS');
    let counts = JSON.parse(localStorage.getItem(countKey) || '{}');
    const todayKey = getTodayIsoDateLocal();
    if (counts.date !== todayKey) {
      counts = { date: todayKey, wa: 0, sms: 0, call: 0 };
    }
    counts.wa = (counts.wa || 0) + 1;
    localStorage.setItem(countKey, JSON.stringify(counts));
    markMyTeamCloudDirty();

    window.open(`https://api.whatsapp.com/send?phone=91${e.mobile}&text=${encodeURIComponent(msg)}`, '_blank');
  }




  // =============================================================
  // 8-LEVEL DETAILED METADATA & INTERACTIVE GAMIFICATION ENGINE
  // =============================================================
  const EIGHT_LEVELS_META = [
    {
      lvl: 1, min: 0, max: 50, name: 'शुरुआत', icon: '🥉', color: '#38bdf8',
      perks: 'शुरुआती फील्ड टूल्स, 30-सेकंड सरल डायरी एंट्री, डिजिटल खताबुक एक्सेस।',
      tips: 'पहले 5 किसानों या साथियों की एंट्री दर्ज करें (+10 अंक प्रति किसान)।'
    },
    {
      lvl: 2, min: 51, max: 150, name: 'फील्ड साथी', icon: '🥈', color: '#4ade80',
      perks: '1-टैप ऑटोमेशन सिस्टम, प्राथमिकता WhatsApp टेम्पलेट्स, बेसिक रिपोर्ट डाउनलोड।',
      tips: '10 फॉलो-अप पूर्ण करें (+50 अंक) और 5 नए किसान जोड़ें (+50 अंक)।'
    },
    {
      lvl: 3, min: 151, max: 300, name: 'एक्टिव प्रमोटर', icon: '🥇', color: '#facc15',
      perks: '6-महीने ऑटोशिप ट्रैकर, कस्टम SMS शेड्यूलर, वीकली रिटेल स्लैब 10% बोनस।',
      tips: '15 किसानों को बायोफिट जैविक उत्पाद व वीडियो शेयर करें (+75 अंक)।'
    },
    {
      lvl: 4, min: 301, max: 500, name: 'स्टार डिस्ट्रीब्यूटर', icon: '💎', color: '#60a5fa',
      perks: 'डिजिटल पेमेंट रसीद लिंक, उधारी ऑटो-रिकवरी रिमाइंडर, लीडरशिप टिप्स।',
      tips: 'उधारी वसूली पूर्ण करें और 20 सक्रिय ग्राहक बनाएं।'
    },
    {
      lvl: 5, min: 501, max: 800, name: 'सिल्वर लीडर', icon: '👑', color: '#f87171',
      perks: 'टीम नेटवर्क मॉनिटर, डायरेक्ट क्लोजिंग रॉयल्टी, कंपनी ई-बुक्स फ्री एक्सेस।',
      tips: 'टीम साथियों को गाइड करें और 50 नियमित फॉलो-अप करें।'
    },
    {
      lvl: 6, min: 801, max: 1200, name: 'गोल्ड मास्टर', icon: '🏆', color: '#fbbf24',
      perks: 'नेशनल टूर क्वालिफायर रडार, 15-दिवसीय क्लोजिंग बूस्ट, स्पेशल लीडरशिप बैज।',
      tips: '15-दिन में ₹50,000 टर्नओवर अचीव करें और 30 नई एंट्रीज जोड़ें।'
    },
    {
      lvl: 7, min: 1201, max: 2000, name: 'डायमंड मेंटर', icon: '🌟', color: '#c084fc',
      perks: 'कार फंड क्लब मान्यता, वीआईपी डिजिटल सपोर्ट, लाइफटाइम 0-एग्रेस वॉल्ट।',
      tips: 'नेटवर्क में 5 नए गोल्ड मास्टर्स तैयार करें।'
    },
    {
      lvl: 8, min: 2001, max: 99999, name: 'क्राउन लीजेंड', icon: '🔱', color: '#fb7185',
      perks: '₹8,19,250 हाईएस्ट 15-दिन कैप क्लब, नेशनल कन्वेंशन मुख्य वक्ता, हॉल ऑफ फेम।',
      tips: 'आरोग्यम भारत के सर्वोच्च मार्गदर्शक! फील्ड लीजेंड।'
    }
  ];

  function render8LevelLockGrid() {
    const gridEl = document.getElementById('diaryInteractiveLevelsGrid');
    if (!gridEl) return;

    const currentPts = Number(localStorage.getItem(getScopedDiaryKey('AI_DIARY_USER_POINTS')) || '15');

    gridEl.innerHTML = EIGHT_LEVELS_META.map(item => {
      const isUnlocked = currentPts >= item.min;
      const statusIcon = isUnlocked ? '🔓' : '🔒';
      const statusText = isUnlocked ? 'खुला है (सक्रिय)' : `लॉक (${item.min} अंक)`;
      const statusColor = isUnlocked ? '#22c55e' : '#f8fafc';
      const cardBorder = isUnlocked ? '2px solid #22c55e' : '1.5px solid #334155';
      const cardBg = isUnlocked ? 'background:#1e293b' : 'background:#0f172a';

      return `
        <div style="${cardBg}; border:${cardBorder}; border-radius:12px; padding:12px; position:relative; box-shadow:0 3px 10px rgba(0,0,0,0.5);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span style="font-size:1.4rem;">${item.icon}</span>
            <button type="button" onclick="window.AarogyamETailer.openLevelInfoModal(${item.lvl})" style="background:#334155; border:1.5px solid #38bdf8; color:#ffffff !important; width:28px; height:28px; border-radius:50%; font-size:0.85rem; font-weight:900; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 6px rgba(0,0,0,0.5);" title="विवरण देखें">ℹ️</button>
          </div>
          <div style="font-weight:900; font-size:0.95rem; color:${item.color} !important; text-shadow:0 1px 3px rgba(0,0,0,0.9); margin-bottom:4px;">
            लेवल ${item.lvl}: ${item.name}
          </div>
          <div style="font-size:0.84rem; color:${statusColor} !important; font-weight:900; display:flex; align-items:center; gap:5px;">
            <span>${statusIcon}</span> <span>${statusText}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function openLevelInfoModal(lvlNum) {
    const item = EIGHT_LEVELS_META.find(x => x.lvl === Number(lvlNum));
    if (!item) return;

    const modal = document.getElementById('levelDetailInfoModal');
    const titleEl = document.getElementById('lvlModalTitle');
    const bodyEl = document.getElementById('lvlModalBody');
    if (!modal) return;

    const currentPts = Number(localStorage.getItem(getScopedDiaryKey('AI_DIARY_USER_POINTS')) || '15');
    const isUnlocked = currentPts >= item.min;

    if (titleEl) {
      titleEl.innerHTML = `<span>${item.icon}</span> <span>लेवल ${item.lvl}: ${item.name} (${item.min} - ${item.max === 99999 ? 'अनंत' : item.max} अंक)</span>`;
    }

    if (bodyEl) {
      bodyEl.innerHTML = `
        <div style="background:#0f172a; border:1px solid #1e3a8a; border-radius:10px; padding:12px; margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:0.80rem; color:#94a3b8;">वर्तमान स्थिति:</span>
            <span style="font-size:0.84rem; font-weight:900; color:${isUnlocked ? '#34d399' : '#f87171'};">
              ${isUnlocked ? '🔓 यह स्तर आपके लिए सक्रिय व अनलॉक है!' : `🔒 यह स्तर लॉक है (आवश्यक: ${item.min} अंक, आपके पास: ${currentPts} अंक)`}
            </span>
          </div>
        </div>

        <div style="margin-bottom:12px;">
          <strong style="color:#facc15; font-size:0.88rem; display:block; margin-bottom:4px;">🎁 इस स्तर के विशेष अधिकार व लाभ:</strong>
          <p style="margin:0; color:#e2e8f0; font-size:0.82rem; line-height:1.6;">${item.perks}</p>
        </div>

        <div style="margin-bottom:8px;">
          <strong style="color:#38bdf8; font-size:0.88rem; display:block; margin-bottom:4px;">🎯 अनलॉक करने हेतु फील्ड टिप्स:</strong>
          <p style="margin:0; color:#cbd5e1; font-size:0.82rem; line-height:1.6;">${item.tips}</p>
        </div>
      `;
    }

    modal.style.display = 'flex';
  }

  function openUniversalShareModalFromHub() {
    const previewEl = document.getElementById('hubMessagePreviewText');
    const msg = previewEl ? previewEl.value : 'आरोग्यम मेरी डायरी';
    const shareId = getAppUserShareId();

    const mainSubj = document.getElementById('hubMainSubjectSelect')?.value || '';
    const subItemId = document.getElementById('hubSubItemSelect')?.value || '';
    const items = hubCatalogData[mainSubj] || [];
    const matchedItem = items.find(i => i.id === subItemId) || null;
    const msgUrlMatch = msg ? msg.match(/https?:\/\/[^\s"'<>]+/i) : null;
    const activeItem = matchedItem || (!msgUrlMatch ? (items[0] || null) : null);

    let refUrl = '';
    if (mainSubj === 'custom_msg') {
      const customLink = (document.getElementById('hubCustomMsgLinkInput')?.value || '').trim();
      if (customLink) {
        const sep = customLink.includes('?') ? '&' : '?';
        refUrl = customLink.includes('share_id=') ? customLink : `${customLink}${sep}share_id=${encodeURIComponent(shareId)}`;
      }
    } else if (activeItem && activeItem.link) {
      const sep = activeItem.link.includes('?') ? '&' : '?';
      refUrl = activeItem.link.includes('share_id=') ? activeItem.link : `${activeItem.link}${sep}share_id=${encodeURIComponent(shareId)}`;
    }
    if (!refUrl && msgUrlMatch && msgUrlMatch[0]) {
      refUrl = msgUrlMatch[0];
    }
    if (!refUrl) {
      refUrl = `https://aarogyamindia.online/?share_id=${encodeURIComponent(shareId)}`;
    }

    const modalTitle = (activeItem && activeItem.title) ? activeItem.title : 'आरोग्यम मेरी डायरी — किसान व टीम डिजिटल असिस्टेंट';

    // NOTE: XP is NOT awarded on simple share; only on actual referral registration (+15 XP) and purchase (+25 XP)
    const currentPts = Number(localStorage.getItem(getScopedDiaryKey('AI_DIARY_USER_POINTS')) || '15');
    render8LevelLockGrid();

    if (typeof window.openUniversalShareModal === 'function') {
      window.openUniversalShareModal({
        title: modalTitle,
        text: msg,
        url: refUrl,
        image: (activeItem && activeItem.image) ? activeItem.image : undefined
      });
    } else if (typeof window.triggerUniversalShare === 'function') {
      window.triggerUniversalShare({
        title: modalTitle,
        text: msg,
        url: refUrl
      });
    } else {
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
    }
  }

  // 15 Master FAQs Controller
  function toggleFaq(num) {
    const ans = document.getElementById(`faqAnswer${num}`);
    const arrow = document.getElementById(`faqArrow${num}`);
    if (!ans) return;

    if (ans.style.display === 'none' || ans.style.display === '') {
      ans.style.display = 'block';
      if (arrow) arrow.textContent = '▴';
    } else {
      ans.style.display = 'none';
      if (arrow) arrow.textContent = '▾';
    }
  }

  function filterFaqs(q) {
    const term = (q || '').toLowerCase().trim();
    document.querySelectorAll('.faq-accordion-item').forEach(item => {
      const text = item.textContent.toLowerCase();
      if (!term || text.includes(term)) {
        item.style.display = 'block';
      } else {
        item.style.display = 'none';
      }
    });
  }

  function updateLiveAnnouncementTicker() {
    const track = document.getElementById('home-live-ticker-track');
    if (!track) return;
    const entries = getLocalDiaryEntries();
    let totalDebit = 0;
    let autoshipCount = 0;
    entries.forEach(e => {
      const amt = Number(e.due_amount) || 0;
      if (amt > 0) totalDebit += amt;
      if (e.is_autoship || e.type === 'autoship') autoshipCount++;
    });
    const pts = Number(localStorage.getItem(getScopedDiaryKey('AI_DIARY_USER_POINTS')) || '15');
    const rank = getRankByPoints(pts);

    track.innerHTML = `⚡ <strong>मेरी डायरी लाइव:</strong> ${rank.name} (${pts} अंक) • 👥 कुल संपर्क: <strong>${entries.length}</strong> • 🔴 बाकी उधारी: <strong>₹${totalDebit.toLocaleString('hi-IN')}</strong> • 🎁 ऑटो कंज्यूमर (AC): <strong>${autoshipCount}</strong> • 🛡️ 100% सुरक्षित 0-एग्रेस लोकल सिक्योर वॉल्ट`;
  }



  // =============================================================
  // KHATABOOK PRO - 100% AUTHENTIC BLUE & WHITE LEDGER ENGINE
  // Zero Egress, Local-First, Calculator Keypad, khata.pe Passbook
  // =============================================================

  let kbPartyType = 'customer'; // 'customer' or 'supplier'
  let kbQuickFilter = 'all';    // 'all', 'dues', 'advance', 'upcoming'
  let kbSearchQuery = '';
  let activeKbCustomer = null;  // currently viewed customer object
  let activeKbTxMode = 'GAVE';  // 'GAVE' or 'GOT'
  let kbCalcExpr = '500';       // current calculator input
  let kbCalcMemory = 0;
  let kbActiveLocalFile = null; // compressed base64 local file

  // Helper: Reliable DB Client
  function getActiveDbClient() {
    if (window.dbClient && typeof window.dbClient.from === 'function') {
      return window.dbClient;
    }
    if (window.supabase && typeof window.supabase.from === 'function') {
      return window.supabase;
    }
    if (window.supabaseClient && typeof window.supabaseClient.from === 'function') {
      return window.supabaseClient;
    }
    const sbLib = (window.supabase && typeof window.supabase.createClient === 'function')
      ? window.supabase
      : ((window.supabaseClient && typeof window.supabaseClient.createClient === 'function') ? window.supabaseClient : null);
    if (sbLib) {
      try {
        window.dbClient = sbLib.createClient(
          "https://qjhjrzsnrtahmhswxyvb.supabase.co",
          "sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU"
        );
        return window.dbClient;
      } catch (err) {
        console.warn('Direct client init error:', err);
      }
    }
    return null;
  }

  // Helper: User-Scoped Khatabook Storage Key
  function getKbStorageKey() {
    const mob = getUserMobile();
    return mob ? ('AI_KHATABOOK_ENTRIES_' + mob) : 'AI_KHATABOOK_ENTRIES';
  }

  // Helper: Get or Init Khatabook Entries (NO FAKE / DUMMY SEEDS, USER SCOPED ONLY)
  function getKbEntries() {
    try {
      const mob = getUserMobile();
      const key = getKbStorageKey();
      let entries = [];
      const userRaw = localStorage.getItem(key);
      if (userRaw && userRaw !== '[]') {
        entries = JSON.parse(userRaw);
      } else if (!mob) {
        // Fallback ONLY for guest user without a phone number
        const globalRaw = localStorage.getItem('AI_KHATABOOK_ENTRIES');
        if (globalRaw && globalRaw !== '[]') {
          entries = JSON.parse(globalRaw);
        } else {
          try {
            const vault = JSON.parse(localStorage.getItem('AI_LOCAL_VAULT') || '{}');
            if (Array.isArray(vault.khata_records) && vault.khata_records.length > 0) {
              entries = vault.khata_records;
            }
          } catch (_) { }
        }
      }
      if (!Array.isArray(entries)) entries = [];
      // Clean filter to prevent any zombie seeds
      return entries.filter(e => {
        const cName = ((e.customer_name || e.name || '') + '').toLowerCase();
        const amt = Number(e.amount) || 0;
        const id = (e.id || '') + '';
        const sc = (e.short_code || '') + '';
        const isDummy = id.includes('seed') ||
          cName.includes('netsurf customer') ||
          cName.includes('rajesh') ||
          (cName === 'aarogyam' && amt === 0) ||
          amt === 124294 ||
          sc === 'NC124K' ||
          sc === 'AGM001';
        return !isDummy;
      });
    } catch (_) {
      return [];
    }
  }

  function saveKbEntries(entries) {
    const mob = getUserMobile();
    const key = getKbStorageKey();
    localStorage.setItem(key, JSON.stringify(entries));
    if (!mob) {
      localStorage.setItem('AI_KHATABOOK_ENTRIES', JSON.stringify(entries));
    }
  }

  // 6-Character Unique Short Code Generator (for /khata?k=...)
  function generateShortCode(mobile) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'K';
    const suffix = (mobile || '').replace(/\D/g, '').slice(-3);
    code += suffix;
    while (code.length < 6) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code.toUpperCase();
  }

  // UUID Generator for PostgreSQL UUID compatibility
  function generateKbUUID() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  // Bidirectional Cloud Fetch: Load entries where user is Distributor OR Customer
  async function loadKbEntriesFromSupabase(forceCloud) {
    if (window.AarogyamKbPro && typeof window.AarogyamKbPro.loadKbEntriesFromSupabase === 'function') {
      return window.AarogyamKbPro.loadKbEntriesFromSupabase(forceCloud);
    }
    const sbUrl = "https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/khatabook_entries";
    const sbKey = "sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU";

    try {
      let myMob = getUserMobile();
      if (!myMob || myMob.length < 10) {
        if (window.AarogyamSession && typeof window.AarogyamSession.getUserMobile === 'function') {
          myMob = window.AarogyamSession.getUserMobile();
        }
      }
      if (!myMob || myMob.length < 10) return;

      const kbSyncKey = 'AI_KB_SYNC_TS_' + myMob;
      try {
        const lastKbSync = Number(sessionStorage.getItem(kbSyncKey) || 0);
        if (lastKbSync && (Date.now() - lastKbSync < 300000)) {
          return;
        }
      } catch (_) { }

      console.log('🔄 Fetching live Khatabook entries from Supabase for mobile:', myMob);
      let fetchedRows = null;

      // Method 1: SDK Client (Explicit columns — Zero select=* Egress Bloat)
      const kbCols = 'id,distributor_mobile,distributor_name,customer_mobile,customer_name,customer_place,party_type,tx_type,amount,bill_details,tx_date,due_date,short_code,proposal_status,bill_mrp_total,bill_discount_amount,paid_now_amount,bill_no,bill_items,created_at,updated_at';
      const client = getActiveDbClient();
      if (client && typeof client.from === 'function') {
        try {
          const { data, error } = await client
            .from('khatabook_entries')
            .select(kbCols)
            .or('distributor_mobile.eq.' + myMob + ',customer_mobile.eq.' + myMob)
            .order('created_at', { ascending: false })
            .limit(500);
          if (!error && Array.isArray(data)) {
            fetchedRows = data;
          } else if (error) {
            console.warn('SDK fetch notice:', error.message);
          }
        } catch (e) {
          console.warn('SDK fetch error:', e);
        }
      }

      // Method 2: Guaranteed Direct REST API Fallback
      if (!fetchedRows && typeof fetch === 'function') {
        try {
          const queryUrl = sbUrl + '?select=' + encodeURIComponent(kbCols) + '&or=(distributor_mobile.eq.' + myMob + ',customer_mobile.eq.' + myMob + ')&order=created_at.desc&limit=500';
          const res = await fetch(queryUrl, {
            headers: {
              'apikey': sbKey,
              'Authorization': 'Bearer ' + sbKey
            }
          });
          if (res.ok) {
            fetchedRows = await res.json();
          }
        } catch (e) {
          console.warn('Direct REST fetch error:', e);
        }
      }

      if (Array.isArray(fetchedRows)) {
        try { sessionStorage.setItem(kbSyncKey, String(Date.now())); } catch (_) { }
        console.log('✅ Loaded ' + fetchedRows.length + ' live Khatabook entries from Supabase cloud!');
        const local = getKbEntries();
        const mergedMap = new Map();
        local.forEach(e => {
          const k = e.id || (e.tx_date + '_' + e.amount + '_' + e.customer_mobile + '_' + e.tx_type);
          mergedMap.set(k, e);
        });
        fetchedRows.forEach(remote => {
          mergedMap.set(remote.id, remote);
        });
        const merged = Array.from(mergedMap.values());
        saveKbEntries(merged);
        renderKhatabookPro();
        const searchVal = document.getElementById('diaryPickerSearchInput')?.value || '';
        if (typeof renderDiaryPickerList === 'function') {
          renderDiaryPickerList(searchVal);
        }
      }
    } catch (err) {
      console.warn('loadKbEntriesFromSupabase error:', err);
    }
  }

  // Real-Time 2-Way Sync from Supabase public.surveys into Local Diary (Strict Per-User Isolation — Zero Admin Leak)
  async function loadCloudSurveysIntoDiary() {
    try {
      if (window.__AI_MYTEAM_FAKE_SESSION_BLOCKED) return;
      const myMob = getUserMobile();
      if (!myMob || myMob.length !== 10) return;

      const isAdminMob = (myMob === '7974422572' || myMob === '7049294111');
      const ADMIN_MASTER_UUID = '52ef705c-bb45-4137-bee4-a3f8df73b676';
      const myShareId = getAppUserShareId();
      const myProfileId = getAppUserProfileId();

      // Without a real Supabase profile UUID (non-admin), NEVER query shared profile_id or AI000004!
      const orConditions = [
        `category_answers->>created_by_mobile.eq.${myMob}`,
        `category_answers->>distributor_mobile.eq.${myMob}`
      ];
      if (myShareId && (myMob === '7974422572' || myShareId.toUpperCase() !== 'AI000004')) {
        orConditions.push(`category_answers->>referred_by.eq.${myShareId}`);
      }
      if (myProfileId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(myProfileId)) {
        if (myMob === '7974422572' || myProfileId.toLowerCase() !== ADMIN_MASTER_UUID) {
          orConditions.push(`profile_id.eq.${myProfileId}`);
        }
      }

      let surveysData = null;

      // Method 1: Direct REST Fetch
      try {
        const queryUrl = `https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/surveys?select=id,profile_id,name,mobile,district,village,state,occupation,selected_categories,category_answers,created_at&or=(${orConditions.join(',')})&order=created_at.desc&limit=150`;
        const res = await fetch(queryUrl, {
          method: 'GET',
          headers: {
            'apikey': SUPABASE_KEY,
            'Authorization': 'Bearer ' + SUPABASE_KEY,
            'Content-Type': 'application/json'
          }
        });
        if (res.ok) {
          surveysData = await res.json();
        }
      } catch (fErr) {
        console.warn('REST fetch surveys err:', fErr);
      }

      // Method 2: SDK fallback
      if (!surveysData && window.supabase && typeof window.supabase.createClient === 'function') {
        try {
          const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
          const { data, error } = await client.from('surveys')
            .select('id, profile_id, name, mobile, district, village, state, occupation, selected_categories, category_answers, created_at')
            .or(orConditions.join(','))
            .order('created_at', { ascending: false })
            .limit(150);
          if (!error && Array.isArray(data)) {
            surveysData = data;
          }
        } catch (_) { }
      }

      if (Array.isArray(surveysData) && surveysData.length > 0) {
        const cloudList = [];
        let localEntries = getLocalDiaryEntries();
        let changed = false;

        surveysData.forEach(s => {
          const sMob = sanitize10DigitMobile(s.mobile || '');
          if (!sMob || sMob === myMob) return;
          const ans = s.category_answers || {};
          const ownerCreated = sanitize10DigitMobile(ans.created_by_mobile || '');
          const ownerDist = sanitize10DigitMobile(ans.distributor_mobile || '');

          // Strict Ownership Filter: Never allow admin (7974422572) or another user's survey into this user's diary
          if (!isAdminMob) {
            if ((ownerCreated && ownerCreated !== myMob) || (ownerDist && ownerDist !== myMob)) return;
            if (String(s.profile_id || '').toLowerCase() === ADMIN_MASTER_UUID && ownerCreated !== myMob && ownerDist !== myMob) return;
            if (String(ans.referred_by || '').toUpperCase() === 'AI000004' && ownerCreated !== myMob && ownerDist !== myMob) return;
          }

          const cloudItem = {
            id: s.id || ('surv_' + sMob),
            name: s.name || 'किसान साथी',
            mobile: sMob,
            place: s.district || s.village || s.state || 'स्थानीय',
            type: ans.type || ans.entity_type || (s.occupation && s.occupation.includes('टीम') ? 'team' : 'customer'),
            team_status: ans.team_status || null,
            need: ans.need || s.occupation || 'सामान्य संपर्क',
            crop_name: ans.crop_name || '',
            crop_problem: ans.crop_problem || '',
            netsurf_id: ans.netsurf_id || '',
            created_at: s.created_at || new Date().toISOString(),
            source: 'smart_diary',
            distributor_mobile: ans.distributor_mobile || myMob,
            referred_by: ans.referred_by || myShareId
          };

          cloudList.push(cloudItem);

          // Merge into Local Diary for cross-device worldwide visibility!
          const existingIdx = localEntries.findIndex(e => sanitize10DigitMobile(e.mobile) === sMob);
          if (existingIdx !== -1) {
            // Update cloud id or any missing details
            if (!localEntries[existingIdx].id || String(localEntries[existingIdx].id).startsWith('demo_')) {
              localEntries[existingIdx].id = s.id;
              changed = true;
            }
            if (s.name && (!localEntries[existingIdx].name || localEntries[existingIdx].name === 'किसान साथी')) {
              localEntries[existingIdx].name = s.name;
              changed = true;
            }
            if (cloudItem.netsurf_id && !localEntries[existingIdx].netsurf_id) {
              localEntries[existingIdx].netsurf_id = cloudItem.netsurf_id;
              changed = true;
            }
          } else {
            // New contact saved on another device (Mobile or Laptop)! Add to local diary
            localEntries.push(cloudItem);
            changed = true;
          }
        });

        localStorage.setItem('AI_CLOUD_SURVEYS_CACHE', JSON.stringify(cloudList));

        if (changed) {
          saveLocalDiaryEntries(localEntries);
          if (typeof renderEntryPageContactList === 'function') renderEntryPageContactList(1);
          if (typeof renderDiaryFollowups === 'function') renderDiaryFollowups();
          if (typeof renderDirectTeamCards === 'function') renderDirectTeamCards();
          if (typeof updateHubQueueProgressUI === 'function') updateHubQueueProgressUI();
          if (typeof updateLiveAnnouncementTicker === 'function') updateLiveAnnouncementTicker();
        }
        console.log(`✅ Synced ${surveysData.length} worldwide surveys into Local Diary & Cache!`);
      }
    } catch (err) {
      console.warn('loadCloudSurveysIntoDiary error:', err);
    }
  }

  // Purge any auto-injected cloud_survey items from local diary so only manually saved entries appear
  function cleanupAutoInjectedDiaryEntries() {
    // Disabled: Cloud surveys are real user diary entries that sync across all devices worldwide
    return;
  }

  // Real-Time 2-Way Sync to Supabase public.khatabook_entries (Dual SDK + REST Engine)
  async function syncKbEntryToSupabaseAsync(entry) {
    const sbUrl = "https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/khatabook_entries";
    const sbKey = "sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU";

    try {
      const myMob = getUserMobile();
      try { if (myMob) sessionStorage.removeItem('AI_KB_SYNC_TS_' + myMob); } catch (_) { }
      const payload = {
        distributor_mobile: entry.distributor_mobile || myMob || '9999999999',
        distributor_name: entry.distributor_name || getUserDisplayName(),
        customer_mobile: entry.customer_mobile,
        customer_name: entry.customer_name,
        customer_place: entry.customer_place || '',
        party_type: entry.party_type || 'customer',
        tx_type: entry.tx_type,
        amount: Number(entry.amount),
        bill_details: entry.bill_details || '',
        tx_date: entry.tx_date || new Date().toISOString().split('T')[0],
        due_date: entry.due_date || null,
        short_code: entry.short_code
      };

      // Only pass id if it is a valid UUID
      if (entry.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entry.id)) {
        payload.id = entry.id;
      }

      let syncedSuccessfully = false;
      let returnedId = null;

      // Method 1: Try SDK Client
      const client = getActiveDbClient();
      if (client && typeof client.from === 'function') {
        try {
          const { data, error } = await client
            .from('khatabook_entries')
            .insert([payload])
            .select();
          if (!error && data && data[0]) {
            syncedSuccessfully = true;
            returnedId = data[0].id;
          } else if (error) {
            console.warn('SDK sync error, falling back to direct REST:', error.message);
          }
        } catch (sdkErr) {
          console.warn('SDK sync exception:', sdkErr);
        }
      }

      // Method 2: Guaranteed Direct REST API Fallback
      if (!syncedSuccessfully && typeof fetch === 'function') {
        try {
          const res = await fetch(sbUrl, {
            method: 'POST',
            headers: {
              'apikey': sbKey,
              'Authorization': 'Bearer ' + sbKey,
              'Content-Type': 'application/json',
              'Prefer': 'return=representation'
            },
            body: JSON.stringify(payload)
          });
          if (res.ok) {
            const data = await res.json();
            if (data && data[0]) {
              syncedSuccessfully = true;
              returnedId = data[0].id;
            }
          } else {
            const errTxt = await res.text();
            console.warn('REST API sync notice:', res.status, errTxt);
          }
        } catch (restErr) {
          console.warn('REST API sync fetch error:', restErr);
        }
      }

      if (syncedSuccessfully) {
        console.log('✅ Khatabook entry synced LIVE to Supabase cloud!', returnedId);
        if (typeof showToast === 'function') {
          showToast('☁️ क्लाउड में लाइव सुरक्षित हो गया!', 'success');
        }
        if (returnedId) {
          entry.id = returnedId;
          const current = getKbEntries();
          const idx = current.findIndex(e => e.short_code === entry.short_code);
          if (idx !== -1) {
            current[idx].id = returnedId;
            saveKbEntries(current);
          }
        }
      } else {
        console.log('ℹ️ Entry safely preserved in local vault (will auto-sync on next connect).');
      }
    } catch (err) {
      console.warn('Khatabook Cloud offline fallback:', err);
    }
  }

  // Set Party Type (ग्राहक / सप्लायर)
  function setKhatabookPartyType(type) {
    kbPartyType = type;
    const custBtn = document.getElementById('kbTabCustomerBtn');
    const suppBtn = document.getElementById('kbTabSupplierBtn');
    if (custBtn && suppBtn) {
      if (type === 'customer') {
        custBtn.classList.add('active');
        suppBtn.classList.remove('active');
      } else {
        suppBtn.classList.add('active');
        custBtn.classList.remove('active');
      }
    }
    renderKhatabookPro();
  }

  // Set Quick Filter (All, Dues, Advance, Upcoming)
  function setKhatabookQuickFilter(filter) {
    kbQuickFilter = filter;
    const chips = document.querySelectorAll('#kbFilterChipsRow .status-pill-btn');
    chips.forEach(chip => {
      if (chip.getAttribute('data-filter') === filter) chip.classList.add('active');
      else chip.classList.remove('active');
    });
    renderKhatabookPro();
  }

  // Filter Search
  function filterKhatabookList(query) {
    kbSearchQuery = (query || '').toLowerCase().trim();
    renderKhatabookPro();
  }

  function toggleKhatabookFilter() {
    const row = document.getElementById('kbFilterChipsRow');
    if (row) {
      row.style.display = (row.style.display === 'none') ? 'flex' : 'none';
    }
  }

  // Render Khatabook Pro Main Dashboard View
  function renderKhatabookPro() {
    if (window.AarogyamKbPro && typeof window.AarogyamKbPro.renderKhatabookPro === 'function') {
      return window.AarogyamKbPro.renderKhatabookPro();
    }
    const listEl = document.getElementById('kbCustomerList');
    const creditEl = document.getElementById('kbSummaryCredit');
    const debitEl = document.getElementById('kbSummaryDebit');
    const bizNameEl = document.getElementById('kbHeaderBusinessName');
    if (!listEl) return;

    if (bizNameEl) {
      const uName = getUserDisplayName();
      bizNameEl.textContent = (uName && uName !== 'Aarogyam User') ? uName : 'Netsurf Networking';
    }

    const allEntries = getKbEntries();
    const myMob = getUserMobile();

    // Group entries by Counterparty (bidirectional support: customer vs distributor)
    const customerMap = new Map();
    allEntries.forEach(e => {
      const isMeCustomer = (myMob && e.customer_mobile === myMob && e.distributor_mobile !== myMob);
      const partyMob = isMeCustomer ? (e.distributor_mobile || '0000000000') : (e.customer_mobile || '0000000000');
      const partyName = isMeCustomer ? (e.distributor_name || 'दुकानदार / साथी') : (e.customer_name || 'ग्राहक');
      const partyPlace = isMeCustomer ? '' : (e.customer_place || 'गाँव / शहर');
      const partyType = isMeCustomer ? 'supplier' : (e.party_type || 'customer');

      if (!customerMap.has(partyMob)) {
        customerMap.set(partyMob, {
          mobile: partyMob,
          name: partyName,
          place: partyPlace,
          party_type: partyType,
          short_code: e.short_code || generateShortCode(partyMob),
          last_date: e.tx_date || '',
          total_gave: 0,
          total_got: 0,
          entries: []
        });
      }
      const c = customerMap.get(partyMob);
      c.entries.push(e);

      // If viewing as customer, distributor GAVE means customer owes (I will give / got)
      if (isMeCustomer) {
        if (e.tx_type === 'GAVE') c.total_got += Number(e.amount) || 0;
        else if (e.tx_type === 'GOT') c.total_gave += Number(e.amount) || 0;
      } else {
        if (e.tx_type === 'GAVE') c.total_gave += Number(e.amount) || 0;
        else if (e.tx_type === 'GOT') c.total_got += Number(e.amount) || 0;
      }

      if (e.tx_date && (!c.last_date || e.tx_date > c.last_date)) c.last_date = e.tx_date;
      if (e.short_code) c.short_code = e.short_code;
    });

    let allParties = Array.from(customerMap.values());
    const custCount = allParties.filter(c => c.party_type === 'customer').length;
    const suppCount = allParties.filter(c => c.party_type === 'supplier').length;

    const custBtn = document.getElementById('kbTabCustomerBtn');
    const suppBtn = document.getElementById('kbTabSupplierBtn');
    if (custBtn) custBtn.innerHTML = 'ग्राहक' + (custCount > 0 ? ' (' + custCount + ')' : '');
    if (suppBtn) suppBtn.innerHTML = 'सप्लायर' + (suppCount > 0 ? ' (' + suppCount + ')' : '');

    // Auto-select supplier tab if user has NO customer entries but HAS supplier entries!
    if (custCount === 0 && suppCount > 0 && kbPartyType === 'customer') {
      kbPartyType = 'supplier';
      if (custBtn && suppBtn) {
        suppBtn.classList.add('active');
        custBtn.classList.remove('active');
      }
    }

    let customers = allParties.filter(c => c.party_type === kbPartyType);

    // Calculate Summary Totals
    let totalWillGive = 0;  // You Will Give (आप देंगे - Credit/Got)
    let totalWillGet = 0;   // You Will Get (आपको मिलेंगे - Debit/Gave)

    customers.forEach(c => {
      const net = c.total_gave - c.total_got;
      if (net > 0) totalWillGet += net;
      else if (net < 0) totalWillGive += Math.abs(net);
    });

    if (creditEl) creditEl.textContent = '₹ ' + totalWillGive.toLocaleString('hi-IN');
    if (debitEl) debitEl.textContent = '₹ ' + totalWillGet.toLocaleString('hi-IN');

    // Filter by Search Query
    if (kbSearchQuery) {
      customers = customers.filter(c =>
        (c.name && c.name.toLowerCase().includes(kbSearchQuery)) ||
        (c.mobile && c.mobile.includes(kbSearchQuery)) ||
        (c.place && c.place.toLowerCase().includes(kbSearchQuery))
      );
    }

    // Filter by Quick Chips
    if (kbQuickFilter === 'dues') {
      customers = customers.filter(c => (c.total_gave - c.total_got) > 0);
    } else if (kbQuickFilter === 'advance') {
      customers = customers.filter(c => (c.total_gave - c.total_got) < 0);
    } else if (kbQuickFilter === 'upcoming') {
      customers = customers.filter(c => c.entries.some(e => e.due_date));
    }

    if (customers.length === 0) {
      listEl.innerHTML = `
        <div style="text-align:center; padding:36px 16px; color:#64748b; font-family:inherit;">
          <div style="font-size:2.2rem; margin-bottom:8px;">📖</div>
          <strong style="color:#0f172a; font-size:1.0rem; display:block;">कोई पार्टी नहीं मिली</strong>
          <span style="font-size:0.80rem; color:#94a3b8; display:block; margin:4px 0 16px 0;">
            नीचे <b>+ ग्राहक जोड़ें</b> बटन दबाकर नया खाता जोड़ें
          </span>
          <button type="button" onclick="window.AarogyamETailer.openAddPartyModal()" style="background:#0052cc; color:#ffffff; border:none; padding:10px 20px; border-radius:24px; font-weight:800; font-size:0.86rem; cursor:pointer;">
            + नया खाता जोड़ें
          </button>
        </div>
      `;
      return;
    }

    // Render Clean White Customer List (Matching Screenshot 0451085c)
    listEl.innerHTML = customers.map(c => {
      const net = c.total_gave - c.total_got;
      const initials = (c.name || 'G').split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase();

      let balanceHtml = '';
      if (net > 0) {
        // Red Debit (आपको मिलेंगे)
        balanceHtml = `
          <div style="text-align:right;">
            <div style="font-size:1.05rem; font-weight:900; color:#dc2626;">₹ ${net.toLocaleString('hi-IN')}</div>
            <div style="display:flex; align-items:center; justify-content:flex-end; gap:6px; margin-top:3px;">
              <span onclick="event.stopPropagation(); window.AarogyamETailer.openPublicPassbookByCode('${c.short_code}')" style="background:#eff6ff; color:#0052cc; border:1px solid #bfdbfe; border-radius:4px; padding:2px 6px; font-size:0.70rem; font-weight:800; cursor:pointer;" title="ऑनलाइन पासबुक देखें">
                📖 पासबुक
              </span>
              <span onclick="event.stopPropagation(); window.AarogyamETailer.sendKbWhatsAppReminderForCustomer('${c.mobile}')" style="font-size:0.75rem; font-weight:800; color:#dc2626; cursor:pointer;">
                रिमाइंड &gt;
              </span>
            </div>
          </div>
        `;
      } else if (net < 0) {
        // Green Credit (आप देंगे / एडवांस)
        balanceHtml = `
          <div style="text-align:right;">
            <div style="font-size:1.05rem; font-weight:900; color:#16a34a;">₹ ${Math.abs(net).toLocaleString('hi-IN')}</div>
            <div style="display:flex; align-items:center; justify-content:flex-end; gap:6px; margin-top:3px;">
              <span onclick="event.stopPropagation(); window.AarogyamETailer.openPublicPassbookByCode('${c.short_code}')" style="background:#eff6ff; color:#0052cc; border:1px solid #bfdbfe; border-radius:4px; padding:2px 6px; font-size:0.70rem; font-weight:800; cursor:pointer;" title="ऑनलाइन पासबुक देखें">
                📖 पासबुक
              </span>
              <span style="font-size:0.70rem; color:#64748b;">(एडवांस जमा)</span>
            </div>
          </div>
        `;
      } else {
        // Zero Balance
        balanceHtml = `
          <div style="text-align:right;">
            <div style="font-size:1.0rem; font-weight:800; color:#64748b;">₹ 0</div>
            <div style="display:flex; align-items:center; justify-content:flex-end; gap:6px; margin-top:3px;">
              <span onclick="event.stopPropagation(); window.AarogyamETailer.openPublicPassbookByCode('${c.short_code}')" style="background:#eff6ff; color:#0052cc; border:1px solid #bfdbfe; border-radius:4px; padding:2px 6px; font-size:0.70rem; font-weight:800; cursor:pointer;" title="ऑनलाइन पासबुक देखें">
                📖 पासबुक
              </span>
              <span style="font-size:0.68rem; color:#94a3b8;">हिसाब चुकता</span>
            </div>
          </div>
        `;
      }

      return `
        <div class="kb-customer-item" onclick="window.AarogyamETailer.openCustomerLedger('${c.mobile}')" style="flex-direction:column; align-items:stretch;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; width:100%;">
            <div style="display:flex; align-items:center; gap:12px;">
              <div class="kb-avatar-circle">
                ${initials}
              </div>
              <div>
                <strong style="font-size:0.96rem; color:#0f172a; display:block; font-weight:800;">${c.name}</strong>
                <span style="font-size:0.74rem; color:#64748b;">
                  ${c.place ? c.place + ' • ' : ''}📱 ${c.mobile}
                </span>
              </div>
            </div>
            ${balanceHtml}
          </div>
          ${buildUnifiedCardActionBar({
            contactId: 'kb_' + c.mobile,
            mobile: c.mobile,
            waJs: `window.AarogyamETailer.sendKbWhatsAppReminderForCustomer('${c.mobile}')`,
            stopPropagation: true
          })}
        </div>
      `;
    }).join('');
  }

  // Open & Close Add Party Modal (With Hardware Back Button & Popstate Support)
  function openAddPartyModal() {
    if (typeof window.isUserLoggedIn === 'function' && !window.isUserLoggedIn()) {
      if (typeof window.openGuestLoginModal === 'function') {
        window.openGuestLoginModal(() => openAddPartyModal(), { title: 'ग्राहक खाता जोड़ने हेतु लॉगिन करें' });
      }
      return;
    }
    const modal = document.getElementById('kbAddPartyModal');
    if (modal) {
      // Clean Form Reset: Never carry over stale data from previous user or entries
      const form = document.getElementById('kbAddPartyForm');
      if (form) form.reset();
      const mobileInput = document.getElementById('kbPartyMobile');
      if (mobileInput) mobileInput.value = '';
      const nameInput = document.getElementById('kbPartyName');
      if (nameInput) nameInput.value = '';
      const placeInput = document.getElementById('kbPartyPlace');
      if (placeInput) placeInput.value = '';
      const hint = document.getElementById('kbMobileLookupHint');
      if (hint) { hint.style.display = 'none'; hint.innerHTML = ''; }

      modal.style.removeProperty('display');
      modal.style.setProperty('display', 'flex', 'important');
      modal.classList.add('show');
      if (mobileInput) {
        setTimeout(() => mobileInput.focus(), 120);
      }
    }
  }

  function closeAddPartyModal() {
    const modal = document.getElementById('kbAddPartyModal');
    if (modal) {
      modal.classList.remove('show');
      modal.style.setProperty('display', 'none', 'important');
      modal.style.display = 'none';
      const form = document.getElementById('kbAddPartyForm');
      if (form) form.reset();
      const mobileInput = document.getElementById('kbPartyMobile');
      if (mobileInput) mobileInput.value = '';
      const nameInput = document.getElementById('kbPartyName');
      if (nameInput) nameInput.value = '';
      const placeInput = document.getElementById('kbPartyPlace');
      if (placeInput) placeInput.value = '';
      const hint = document.getElementById('kbMobileLookupHint');
      if (hint) { hint.style.display = 'none'; hint.innerHTML = ''; }
    }
  }

  // Handle Add Party Submit
  function handleKbAddPartySubmit(e) {
    e.preventDefault();
    const name = (document.getElementById('kbPartyName')?.value || '').trim();
    const mobile = sanitize10DigitMobile(document.getElementById('kbPartyMobile')?.value || '');
    const place = (document.getElementById('kbPartyPlace')?.value || '').trim();
    const radios = document.getElementsByName('kbPartyTypeRadio');
    let partyType = 'customer';
    for (const r of radios) {
      if (r.checked) { partyType = r.value; break; }
    }

    if (!name || mobile.length !== 10) {
      alert('कृपया मान्य नाम और 10-अंकीय मोबाइल नंबर भरें!');
      return;
    }

    const shortCode = generateShortCode(mobile);
    const newEntry = {
      id: 'kb_' + Date.now(),
      distributor_mobile: getUserMobile(),
      distributor_name: getUserDisplayName(),
      customer_mobile: mobile,
      customer_name: name,
      customer_place: place || 'गाँव / शहर',
      party_type: partyType,
      tx_type: 'GAVE',
      amount: 0,
      bill_details: 'नया खाता सृजित',
      tx_date: new Date().toISOString().split('T')[0],
      due_date: '',
      short_code: shortCode,
      created_at: new Date().toISOString()
    };

    const entries = getKbEntries();
    // Check if customer already exists
    const exists = entries.some(item => item.customer_mobile === mobile);
    if (!exists) {
      entries.unshift(newEntry);
      saveKbEntries(entries);

      // Read selected categories
      const selectedCats = [];
      try {
        document.querySelectorAll('input[name="kbPartyCategory"]:checked').forEach(c => selectedCats.push(c.value));
      } catch (_) { }
      const catLabel = selectedCats.length ? selectedCats.join(', ') : (partyType === 'supplier' ? 'सप्लायर' : 'खाता ग्राहक');

      // Sync active lead to Supabase surveys (Zero-Duplicate Pipeline XXIX, Local-First Phonebook)
      try {
        if (window.supabase && typeof window.supabase.createClient === 'function') {
          const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
          const myShareId = getAppUserShareId() || 'AI000072';
          const myProfileId = getAppUserProfileId();

          const surveyPayload = {
            profile_id: myProfileId,
            name: name,
            mobile: mobile,
            occupation: catLabel || (partyType === 'supplier' ? 'सप्लायर' : 'खाता ग्राहक'),
            state: place || 'मध्य प्रदेश',
            district: place || 'स्थानीय',
            village: place || 'स्थानीय',
            selected_categories: selectedCats.length ? selectedCats : ['khatabook_party'],
            category_answers: {
              source: 'khatabook_party',
              party_type: partyType,
              referred_by: myShareId,
              timestamp: new Date().toISOString()
            }
          };

          client.from('surveys').insert([surveyPayload]).then(({ data, error }) => {
            if (error) console.warn('KB Surveys insert error:', error.message);
            else console.log('✅ KB Party synced into surveys table:', data);
          }).catch((err) => { console.warn('KB Surveys insert exception:', err); });
        }
      } catch (_) { }
    }

    closeAddPartyModal();
    renderKhatabookPro();
    showToast('✓ ' + name + ' का खाता सफलतापूर्वक जुड़ गया!', 'success');
    // Automatically open ledger for this customer
    openCustomerLedger(mobile);

    if (window.AarogyamTeamSecurity && typeof window.AarogyamTeamSecurity.checkFirstTimeOptInPrompt === 'function') {
      setTimeout(() => {
        window.AarogyamTeamSecurity.checkFirstTimeOptInPrompt();
      }, 450);
    }
  }

  function sendKbWelcomeWhatsApp(mobile, name, shortCode) {
    const sName = getUserDisplayName();
    const sMob = getUserMobile();
    const passbookLink = 'https://aarogyamindia.online/pages/myteam-bahikhata.html?code=' + encodeURIComponent(shortCode);
    const msg = '📕 *आरोग्यम डिजिटल बहीखाता* 🙏\n\n' +
      'नमस्ते *' + (name || 'साथी') + ' जी*,\n' +
      '*' + sName + '* (📞 ' + sMob + ') ने आपका डिजिटल खाता Aarogyam India में सुरक्षित रूप से शुरू किया है।\n\n' +
      '📖 *अपनी पूरी डिजिटल पासबुक और लेन-देन हिसाब यहाँ देखें:*\n' +
      passbookLink + '\n\n' +
      '*(इस लिंक पर क्लिक करके आप अपना पूरा हिसाब कभी भी पारदर्शी रूप से देख सकते हैं)*\n\n' +
      '— *' + sName + '* • Aarogyam India';
    window.open('https://api.whatsapp.com/send?phone=91' + mobile + '&text=' + encodeURIComponent(msg), '_blank');
  }

  // Open Customer Detail / Ledger Passbook Modal
  function openCustomerLedger(mobile) {
    if (window.AarogyamKbPro && typeof window.AarogyamKbPro.openCustomerLedger === 'function') {
      return window.AarogyamKbPro.openCustomerLedger(mobile);
    }
    const allEntries = getKbEntries();
    const customerEntries = allEntries.filter(e => e.customer_mobile === mobile);
    if (customerEntries.length === 0) return;

    const first = customerEntries[0];
    activeKbCustomer = {
      mobile: mobile,
      name: first.customer_name || 'ग्राहक',
      place: first.customer_place || '',
      party_type: first.party_type || 'customer',
      short_code: first.short_code || generateShortCode(mobile),
      entries: customerEntries
    };

    // Calculate totals
    let gave = 0;
    let got = 0;
    customerEntries.forEach(e => {
      if (e.tx_type === 'GAVE') gave += Number(e.amount) || 0;
      else if (e.tx_type === 'GOT') got += Number(e.amount) || 0;
    });

    const net = gave - got;

    // Update Header
    const nameEl = document.getElementById('kbLedgerHeaderName');
    const avatarEl = document.getElementById('kbLedgerHeaderAvatar');
    const badgeEl = document.getElementById('kbLedgerHeaderBadge');
    const secNameEl = document.getElementById('kbLedgerSecurityName');
    const balEl = document.getElementById('kbLedgerNetBalance');

    if (nameEl) nameEl.textContent = activeKbCustomer.name;
    if (secNameEl) secNameEl.textContent = activeKbCustomer.name;
    if (avatarEl) {
      avatarEl.textContent = (activeKbCustomer.name || 'G').split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase();
    }
    if (badgeEl) {
      badgeEl.textContent = activeKbCustomer.party_type === 'supplier' ? 'सप्लायर' : 'ग्राहक';
    }

    if (balEl) {
      if (net > 0) {
        balEl.textContent = '₹ ' + net.toLocaleString('hi-IN') + ' Dr (लेना है)';
        balEl.style.color = '#dc2626';
      } else if (net < 0) {
        balEl.textContent = '₹ ' + Math.abs(net).toLocaleString('hi-IN') + ' Cr (देना है)';
        balEl.style.color = '#16a34a';
      } else {
        balEl.textContent = '₹ 0 (हिसाब चुकता)';
        balEl.style.color = '#64748b';
      }
    }

    // Render Transaction Feed
    const feed = document.getElementById('kbLedgerFeedContainer');
    if (feed) {
      if (customerEntries.length === 0 || (customerEntries.length === 1 && customerEntries[0].amount === 0)) {
        feed.innerHTML = `
          <div style="text-align:center; padding:40px 16px; color:#64748b;">
            <div style="font-size:2rem; margin-bottom:8px;">🤝</div>
            <strong style="color:#0f172a; font-size:1.0rem; display:block;">${activeKbCustomer.name} के साथ लेन-देन जोड़ना शुरू करें</strong>
            <span style="font-size:0.78rem; color:#94a3b8; display:block; margin:6px 0 20px 0;">
              नीचे लाल या हरे बटन से पहला लेन-देन दर्ज करें
            </span>
            <div style="font-size:1.8rem; color:#cbd5e1; animation:bounce 1.5s infinite;">↓</div>
          </div>
        `;
      } else {
        // Sort newest first
        const sorted = [...customerEntries].filter(e => Number(e.amount) > 0).sort((a, b) => (b.tx_date || '').localeCompare(a.tx_date || ''));

        feed.innerHTML = sorted.map(e => {
          const isGave = e.tx_type === 'GAVE';
          const localThumb = e.bill_local_id ? localStorage.getItem('AI_KB_ATTACH_' + e.bill_local_id) : null;
          return `
            <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:10px; padding:12px; margin-bottom:10px; box-shadow:0 1px 4px rgba(0,0,0,0.03);">
              <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <div>
                  <div style="font-size:0.75rem; color:#64748b; font-weight:700;">
                    📅 ${e.tx_date || 'आज'} ${e.due_date ? '• वादा: ' + e.due_date : ''}
                  </div>
                  <strong style="font-size:0.92rem; color:#0f172a; display:block; margin-top:2px;">
                    ${e.bill_details || (isGave ? 'सामान दिया' : 'भुगतान प्राप्त हुआ')}
                  </strong>
                  ${localThumb ? `
                    <div style="margin-top:6px;">
                      <img src="${localThumb}" style="max-width:80px; max-height:80px; border-radius:6px; border:1px solid #cbd5e1; cursor:pointer;" onclick="window.open('${localThumb}')" title="बिल देखें (लोकल सुरक्षित)">
                    </div>
                  ` : ''}
                </div>
                <div style="text-align:right;">
                  <span style="display:inline-block; padding:4px 10px; border-radius:6px; font-weight:900; font-size:0.95rem; background:${isGave ? '#fee2e2' : '#dcfce7'}; color:${isGave ? '#dc2626' : '#15803d'};">
                    ${isGave ? '- ₹ ' : '+ ₹ '}${Number(e.amount).toLocaleString('hi-IN')}
                  </span>
                  <div style="display:flex; align-items:center; justify-content:flex-end; gap:8px; margin-top:4px;">
                    <span style="font-size:0.72rem; color:#64748b; font-weight:700;">
                      ${isGave ? 'आपने दिए' : 'आपको मिले'}
                    </span>
                    <button type="button" onclick="window.AarogyamETailer.deleteKbTransaction('${e.id}')" style="background:none; border:none; color:#ef4444; font-size:0.80rem; cursor:pointer; padding:2px;" title="यह लेन-देन डिलीट करें">
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    const modal = document.getElementById('kbCustomerLedgerModal');
    if (modal) modal.style.display = 'flex';
  }

  function closeCustomerLedgerModal() {
    const modal = document.getElementById('kbCustomerLedgerModal');
    if (modal) modal.style.display = 'none';
  }

  function callCurrentKbCustomer() {
    if (activeKbCustomer && activeKbCustomer.mobile) {
      window.location.href = 'tel:' + activeKbCustomer.mobile;
    }
  }

  // Open Add Transaction Screen with Calculator
  function openAddTxModal(mode) {
    if (window.AarogyamKbPro && typeof window.AarogyamKbPro.openAddTxModal === 'function') {
      return window.AarogyamKbPro.openAddTxModal(mode);
    }
    if (typeof window.isUserLoggedIn === 'function' && !window.isUserLoggedIn()) {
      if (typeof window.openGuestLoginModal === 'function') {
        window.openGuestLoginModal(() => openAddTxModal(mode), { reason: 'लेन-देन (जमा / उधारी) जोड़ने के लिए कृपया अपना नाम व मोबाइल नंबर दर्ज करें।' });
      }
      return;
    }
    if (!activeKbCustomer) return;
    activeKbTxMode = mode; // 'GAVE' or 'GOT'
    kbCalcExpr = '500';
    kbActiveLocalFile = null;

    const header = document.getElementById('kbTxModalHeader');
    const title = document.getElementById('kbTxModalTitle');
    const saveBtn = document.getElementById('kbBtnSaveTx');
    const amtInput = document.getElementById('kbTxAmountInput');
    const dateInput = document.getElementById('kbTxDateInput');
    const preview = document.getElementById('kbTxAttachmentPreview');

    if (header && title && saveBtn) {
      if (mode === 'GAVE') {
        header.style.background = '#be123c';
        title.textContent = `आपने ${activeKbCustomer.name} को दिए`;
        saveBtn.style.background = '#be123c';
        saveBtn.textContent = 'सेव करें (आपने दिए)';
      } else {
        header.style.background = '#15803d';
        title.textContent = `आपको ${activeKbCustomer.name} से मिले`;
        saveBtn.style.background = '#15803d';
        saveBtn.textContent = 'सेव करें (आपको मिले)';
      }
    }

    if (amtInput) amtInput.value = '500';
    if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
    if (preview) preview.innerHTML = 'कोई बिल संलग्न नहीं है (डिवाइस में ही सुरक्षित रहेगा)';

    const modal = document.getElementById('kbAddTxModal');
    if (modal) modal.style.display = 'flex';
  }

  function closeAddTxModal() {
    const modal = document.getElementById('kbAddTxModal');
    if (modal) modal.style.display = 'none';
  }

  // In-Built Smart Calculator Keypad Handler
  function kbCalcPress(key) {
    if (window.AarogyamKbPro && typeof window.AarogyamKbPro.kbCalcPress === 'function') {
      return window.AarogyamKbPro.kbCalcPress(key);
    }
    const amtInput = document.getElementById('kbTxAmountInput');
    if (!amtInput) return;

    const evalSafe = (expr) => {
      const cleaned = String(expr || '0').replace(/[^0-9+\-*/.]/g, '').replace(/[+\-*/.]+$/, '');
      return cleaned ? Number(Function('"use strict";return (' + cleaned + ')')()) || 0 : 0;
    };

    if (key === 'C') {
      kbCalcExpr = '0';
    } else if (key === 'DEL') {
      kbCalcExpr = kbCalcExpr.length > 1 ? kbCalcExpr.slice(0, -1) : '0';
    } else if (key === 'M+') {
      try { kbCalcMemory += evalSafe(kbCalcExpr); } catch (_) { }
    } else if (key === 'M-') {
      try { kbCalcMemory -= evalSafe(kbCalcExpr); } catch (_) { }
    } else if (key === '=') {
      try {
        const evaluated = evalSafe(kbCalcExpr);
        kbCalcExpr = String(Math.round(evaluated * 100) / 100);
      } catch (_) { }
    } else {
      if (kbCalcExpr === '0' && key !== '.') {
        kbCalcExpr = key;
      } else {
        kbCalcExpr += key;
      }
    }

    amtInput.value = kbCalcExpr;
  }

  // Handle Local Bill Attachment (Canvas WebP Compression -> Local Storage)
  function handleKbLocalAttachment(input) {
    if (!input.files || !input.files[0]) return;
    const file = input.files[0];
    const preview = document.getElementById('kbTxAttachmentPreview');

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = function (e) {
        const img = new Image();
        img.onload = function () {
          // Offscreen Canvas Compression (600px max, 0.6 WebP quality = ~25 KB)
          const canvas = document.createElement('canvas');
          const maxDim = 600;
          let w = img.width;
          let h = img.height;
          if (w > h && w > maxDim) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else if (h > maxDim) {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const compressedDataUrl = canvas.toDataURL('image/webp', 0.6);
          kbActiveLocalFile = compressedDataUrl;

          if (preview) {
            preview.innerHTML = `
              <div style="display:flex; align-items:center; gap:8px; margin-top:4px;">
                <img src="${compressedDataUrl}" style="width:40px; height:40px; object-fit:cover; border-radius:4px; border:1px solid #10b981;">
                <span style="color:#15803d; font-weight:800; font-size:0.75rem;">✅ बिल फोटो सुरक्षित (~25KB, 0 सर्वर लोड)</span>
              </div>
            `;
          }
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    } else {
      // PDF or other
      if (preview) {
        preview.innerHTML = `<span style="color:#0284c7; font-weight:800; font-size:0.75rem;">📄 ${file.name} (लोकल संलग्न)</span>`;
      }
    }
  }

  // Save Transaction
  function saveKbTransaction() {
    if (window.AarogyamKbPro && typeof window.AarogyamKbPro.saveKbTransaction === 'function') {
      return window.AarogyamKbPro.saveKbTransaction();
    }
    if (typeof window.isUserLoggedIn === 'function' && !window.isUserLoggedIn()) {
      if (typeof window.openGuestLoginModal === 'function') {
        window.openGuestLoginModal(() => saveKbTransaction(), { reason: 'लेन-देन सेव करने के लिए कृपया अपना नाम व मोबाइल नंबर दर्ज करें।' });
      }
      return;
    }
    if (!activeKbCustomer) return;
    let amt = 0;
    try {
      amt = Math.abs(eval(kbCalcExpr.replace(/[^0-9+\-*/.]/g, ''))) || 0;
    } catch (_) {
      amt = Number(document.getElementById('kbTxAmountInput')?.value) || 0;
    }

    if (amt <= 0) {
      alert('कृपया 0 से अधिक की राशि दर्ज करें!');
      return;
    }

    const details = (document.getElementById('kbTxDetailsInput')?.value || '').trim();
    const txDate = document.getElementById('kbTxDateInput')?.value || new Date().toISOString().split('T')[0];
    const dueDate = document.getElementById('kbTxDueDateInput')?.value || '';

    // Local Attachment ID
    let localFileId = null;
    if (kbActiveLocalFile) {
      localFileId = 'att_' + Date.now();
      try {
        localStorage.setItem('AI_KB_ATTACH_' + localFileId, kbActiveLocalFile);
      } catch (err) {
        console.warn('Local attachment storage limit reached:', err);
      }
    }

    const myMob = getUserMobile();
    const custMob = activeKbCustomer.mobile;
    const baseCode = generateShortCode(custMob);
    // Ensure globally unique code for Supabase unique constraint
    const uniqueTxCode = baseCode + '_' + Math.random().toString(36).slice(2, 6).toUpperCase();

    const newTx = {
      id: generateKbUUID(),
      distributor_mobile: myMob || '7049294111',
      distributor_name: getUserDisplayName(),
      customer_mobile: custMob,
      customer_name: activeKbCustomer.name,
      customer_place: activeKbCustomer.place || '',
      party_type: activeKbCustomer.party_type || 'customer',
      tx_type: activeKbTxMode,
      amount: amt,
      bill_details: details,
      bill_local_id: localFileId,
      tx_date: txDate,
      due_date: dueDate,
      short_code: uniqueTxCode,
      created_at: new Date().toISOString()
    };

    const entries = getKbEntries();
    entries.unshift(newTx);
    saveKbEntries(entries);

    // Sync to Supabase in background
    syncKbEntryToSupabaseAsync(newTx);

    closeAddTxModal();
    renderKhatabookPro();
    openCustomerLedger(activeKbCustomer.mobile);

    if (window.AarogyamTeamSecurity && typeof window.AarogyamTeamSecurity.checkFirstTimeOptInPrompt === 'function') {
      setTimeout(() => {
        window.AarogyamTeamSecurity.checkFirstTimeOptInPrompt();
      }, 700);
    }

    // Offer to send WhatsApp receipt
    const promptMsg = activeKbTxMode === 'GAVE'
      ? `✅ ₹${amt} की प्रविष्टि दर्ज हो गई!\n\nक्या आप ${activeKbCustomer.name} को WhatsApp पर डिजिटल रसीद व पासबुक लिंक भेजना चाहते हैं?`
      : `✅ ₹${amt} का जमा भुगतान दर्ज हो गया!\n\nक्या आप ${activeKbCustomer.name} को WhatsApp पर भुगतान रसीद भेजना चाहते हैं?`;

    if (confirm(promptMsg)) {
      sendKbWhatsAppReminderForCustomer(activeKbCustomer.mobile, newTx);
    }
  }

  // Send WhatsApp Reminder / Statement with Short Link
  function sendKbWhatsAppReminder() {
    if (!activeKbCustomer) return;
    const allEntries = getKbEntries();
    const customerEntries = allEntries.filter(e => e.customer_mobile === activeKbCustomer.mobile);
    const today = new Date().toISOString().split('T')[0];
    const latestTx = (customerEntries.length > 0 && customerEntries[0].tx_date === today) ? customerEntries[0] : null;
    sendKbWhatsAppReminderForCustomer(activeKbCustomer.mobile, latestTx);
  }

  function shareKbTransaction(txId) {
    const allEntries = getKbEntries();
    const tx = allEntries.find(e => e.id === txId);
    if (!tx) return;
    sendKbWhatsAppReminderForCustomer(tx.customer_mobile, tx);
  }

  function sendKbWhatsAppReminderForCustomer(mobile, recentTx) {
    if (window.AarogyamKbPro && typeof window.AarogyamKbPro.sendKbWhatsAppReminderForCustomer === 'function') {
      return window.AarogyamKbPro.sendKbWhatsAppReminderForCustomer(mobile, recentTx);
    }
    const allEntries = getKbEntries();
    const customerEntries = allEntries.filter(e => e.customer_mobile === mobile);
    if (customerEntries.length === 0) return;

    const first = customerEntries[0];
    const sName = getUserDisplayName();
    const sMob = getUserMobile();
    const shareId = getAppUserShareId();

    let gave = 0;
    let got = 0;
    customerEntries.forEach(e => {
      if (e.tx_type === 'GAVE') gave += Number(e.amount) || 0;
      else if (e.tx_type === 'GOT') got += Number(e.amount) || 0;
    });

    const net = gave - got;
    const shortCode = (recentTx && recentTx.short_code) || first.short_code || generateShortCode(mobile);
    const shortLink = 'https://aarogyamindia.online/pages/myteam-bahikhata.html?code=' + shortCode + '&ref=' + encodeURIComponent(shareId);

    const custName = first.customer_name || 'किसान साथी';
    let msg = '';

    if (recentTx && recentTx.amount) {
      // 1. Transaction Alert with BOTH Today's Entry AND Total Balance
      const recentAmt = Number(recentTx.amount).toLocaleString('hi-IN');
      const isGave = recentTx.tx_type === 'GAVE';
      const txTypeText = isGave ? 'आपने सामान लिया / दिए' : 'भुगतान जमा मिला / आपने दिए';
      const recentDate = recentTx.tx_date || new Date().toISOString().split('T')[0];
      const statusText = net > 0 ? 'बाकी देना है' : (net < 0 ? 'एडवांस जमा है' : 'हिसाब चुकता');

      msg = '🌾 *नमस्ते ' + custName + ' जी!* 🙏\n\n' +
        'आज आपके खाते में नया लेन-देन दर्ज हुआ है:\n' +
        '🔹 *आज की एंट्री:* ₹' + recentAmt + ' (' + txTypeText + ')\n' +
        (recentTx.bill_details ? ('📝 *सामान/बिल विवरण:* ' + recentTx.bill_details + '\n') : '') +
        '💰 *अब आपका कुल बकाया हिसाब:* *₹' + Math.abs(net).toLocaleString('hi-IN') + '* (' + statusText + ')\n\n' +
        '📖 *अपनी पूरी डिजिटल पासबुक और बिल यहाँ देखें:*\n' +
        shortLink + '\n\n' +
        '*(इस लिंक पर क्लिक करके आप अपना पूरा हिसाब पारदर्शी रूप से देख सकते हैं)*\n\n' +
        '— *' + sName + '* (' + sMob + ') • *Aarogyam India डिजिटल खाता बुक*';
    } else {
      // 2. General Ledger Statement Reminder
      if (net > 0) {
        msg = '📕 *आरोग्यम डिजिटल बहीखाता*\n' +
          '━━━━━━━━━━━━━━━━━━━\n' +
          '🌾 *नमस्ते ' + custName + ' जी!* 🙏\n\n' +
          'आपके खाते में *' + sName + '* (📞 ' + sMob + ') का कुल हिसाब दर्ज है:\n\n' +
          '💰 *कुल बकाया राशि:* *₹' + net.toLocaleString('hi-IN') + '* (बाकी देना है)\n' +
          '━━━━━━━━━━━━━━━━━━━\n\n' +
          '📖 *अपनी पूरी डिजिटल पासबुक और सभी बिल यहाँ देखें:*\n' +
          '👉 ' + shortLink + '\n\n' +
          '*(इस लिंक पर क्लिक करके आप अपना पूरा हिसाब पारदर्शी रूप से देख सकते हैं)*\n\n' +
          'धन्यवाद! — *' + sName + '*';
      } else {
        msg = '📕 *आरोग्यम डिजिटल बहीखाता*\n' +
          '━━━━━━━━━━━━━━━━━━━\n' +
          '🌾 *नमस्ते ' + custName + ' जी!* 🙏\n\n' +
          '*' + sName + '* (📞 ' + sMob + ') के साथ आपका हिसाब चुकता है।\n\n' +
          '📖 *अपनी पूरी डिजिटल पासबुक यहाँ देखें:*\n' +
          '👉 ' + shortLink + '\n\n' +
          'धन्यवाद! — *' + sName + '*';
      }
    }

    window.open('https://api.whatsapp.com/send?phone=91' + mobile + '&text=' + encodeURIComponent(msg), '_blank');
  }

  // Send SMS Reminder
  function sendKbSmsReminder() {
    if (!activeKbCustomer) return;
    const allEntries = getKbEntries();
    const customerEntries = allEntries.filter(e => e.customer_mobile === activeKbCustomer.mobile);
    let gave = 0;
    let got = 0;
    customerEntries.forEach(e => {
      if (e.tx_type === 'GAVE') gave += Number(e.amount) || 0;
      else if (e.tx_type === 'GOT') got += Number(e.amount) || 0;
    });
    const net = gave - got;
    const shortCode = activeKbCustomer.short_code || generateShortCode(activeKbCustomer.mobile);
    const shortLink = `https://aarogyamindia.online/pages/myteam-bahikhata.html?code=${shortCode}`;
    const sName = getUserDisplayName();
    const text = `Namaste ${activeKbCustomer.name}! Aapka ${sName} ke pass kul bakaya Rs.${net} hai. Passbook dekhein: ${shortLink}`;
    window.location.href = `sms:+91${activeKbCustomer.mobile}?body=${encodeURIComponent(text)}`;
  }

  // Open khata.pe Style Public Passbook View
  function openCustomerPassbookDirect() {
    if (!activeKbCustomer) return;
    openPublicPassbookByCode(activeKbCustomer.short_code || generateShortCode(activeKbCustomer.mobile));
  }

  async function openPublicPassbookByCode(shortCode) {
    if (!shortCode) return;
    const cleanCode = shortCode.trim();
    const sbUrl = "https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/khatabook_entries";
    const sbKey = "sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU";

    console.log('📖 Opening Public Passbook for code:', cleanCode);

    // 1. Always try live Supabase cloud FIRST by short_code so edited proposals on old links always show latest cloud state
    const local = getKbEntries();
    let anchorEntry = null;
    try {
      const res = await fetch(sbUrl + '?short_code=eq.' + encodeURIComponent(cleanCode) + '&limit=1', {
        cache: 'no-store',
        headers: { 'apikey': sbKey, 'Authorization': 'Bearer ' + sbKey }
      });
      if (res.ok) {
        const rows = await res.json();
        if (rows && rows.length > 0) anchorEntry = rows[0];
      }
    } catch (err) {
      console.warn('Initial short_code fetch notice:', err);
    }

    if (!anchorEntry) {
      anchorEntry = local.find(e => e.short_code === cleanCode);
    }

    // Fallback: check by prefix (before _)
    if (!anchorEntry && cleanCode.includes('_')) {
      const prefix = cleanCode.split('_')[0];
      try {
        const res = await fetch(sbUrl + '?short_code=like.' + encodeURIComponent(prefix) + '%25&limit=1', {
          cache: 'no-store',
          headers: { 'apikey': sbKey, 'Authorization': 'Bearer ' + sbKey }
        });
        if (res.ok) {
          const rows = await res.json();
          if (rows && rows.length > 0) anchorEntry = rows[0];
        }
      } catch (_) { }
      if (!anchorEntry) {
        anchorEntry = local.find(e => e.short_code && e.short_code.startsWith(prefix));
      }
    }

    if (!anchorEntry) {
      alert('पासबुक रिकॉर्ड लोड नहीं हो सका या लिंक अमान्य है।');
      return;
    }

    // 2. CRITICAL FIX: Load ALL transactions between this Customer & Distributor (Complete Statement!)
    const custMob = anchorEntry.customer_mobile;
    const distMob = anchorEntry.distributor_mobile;

    let fullStatement = [];

    // A) Local matches
    const localStatement = local.filter(e => e.customer_mobile === custMob && e.distributor_mobile === distMob);
    fullStatement = [...localStatement];

    // B) Supabase remote matches (authoritative latest cloud truth overrides stale local entries)
    try {
      const qUrl = sbUrl + '?customer_mobile=eq.' + encodeURIComponent(custMob) + '&distributor_mobile=eq.' + encodeURIComponent(distMob) + '&order=tx_date.asc,created_at.asc';
      const res = await fetch(qUrl, {
        cache: 'no-store',
        headers: { 'apikey': sbKey, 'Authorization': 'Bearer ' + sbKey }
      });
      if (res.ok) {
        const remoteRows = await res.json();
        if (Array.isArray(remoteRows) && remoteRows.length > 0) {
          const mergedMap = new Map();
          fullStatement.forEach(r => mergedMap.set(r.id || (r.tx_date + '_' + r.amount + '_' + r.tx_type), r));
          remoteRows.forEach(r => mergedMap.set(r.id, r));
          fullStatement = Array.from(mergedMap.values());
        }
      }
    } catch (e) {
      console.warn('Full statement remote fetch notice:', e);
    }

    if (fullStatement.length === 0) {
      fullStatement = [anchorEntry];
    }

    // 3. Render the Complete, Beautiful, Fully-Responsive Passbook!
    renderPassbookModalWithEntries(fullStatement);
  }

  function renderPassbookModalWithEntries(entries) {
    if (!entries || entries.length === 0) return;
    if (window.AarogyamKbPro && typeof window.AarogyamKbPro.renderPassbookModalWithEntries === 'function') {
      return window.AarogyamKbPro.renderPassbookModalWithEntries(entries);
    }
    const first = entries[0];
    const distNameEl = document.getElementById('kbPassbookDistributorName');
    const distDetEl = document.getElementById('kbPassbookDistributorDetails');
    const totDebEl = document.getElementById('kbPassbookTotalDebit');
    const totCredEl = document.getElementById('kbPassbookTotalCredit');
    const netBalEl = document.getElementById('kbPassbookNetBalance');
    const tableBody = document.getElementById('kbPassbookTableBody');
    const dateRangeEl = document.getElementById('kbPassbookDateRange');

    let totalGave = 0;
    let totalGot = 0;

    // Sort chronologically (oldest to newest for accurate running balance)
    const sorted = [...entries].sort((a, b) => {
      const dA = (a.tx_date || '') + ' ' + (a.created_at || '');
      const dB = (b.tx_date || '') + ' ' + (b.created_at || '');
      return dA.localeCompare(dB);
    });

    let runningBalance = 0;
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const formatKhataDate = function (dStr) {
      if (!dStr) return 'आज';
      const parts = dStr.split('-');
      if (parts.length !== 3) return dStr;
      const day = parts[2].padStart(2, '0');
      const mIdx = parseInt(parts[1], 10) - 1;
      const mName = monthNames[mIdx] || parts[1];
      return day + ' ' + mName;
    };

    const formatFullDate = function (dStr) {
      if (!dStr) return '';
      const parts = dStr.split('-');
      if (parts.length !== 3) return dStr;
      const day = parts[2].padStart(2, '0');
      const mIdx = parseInt(parts[1], 10) - 1;
      const mName = monthNames[mIdx] || parts[1];
      return day + ' ' + mName + ' ' + parts[0];
    };

    // Calculate running balance per entry
    const entriesWithBalance = sorted.map((e) => {
      const isGave = e.tx_type === 'GAVE';
      const amt = Number(e.amount) || 0;
      if (isGave) {
        totalGave += amt;
        runningBalance += amt;
      } else {
        totalGot += amt;
        runningBalance -= amt;
      }
      return {
        entry: e,
        isGave: isGave,
        amount: amt,
        balanceAfter: runningBalance
      };
    });

    // Display latest entries on top (like Khatabook)
    const reversed = [...entriesWithBalance].reverse();

    const rowsHtml = reversed.map((item, idx) => {
      const e = item.entry;
      const isGave = item.isGave;
      const amt = item.amount;
      const bal = item.balanceAfter;
      const dateFormatted = formatKhataDate(e.tx_date);
      const isLatest = (idx === 0);

      const balStr = bal > 0
        ? (bal.toLocaleString('hi-IN') + ' Dr')
        : (bal < 0 ? (Math.abs(bal).toLocaleString('hi-IN') + ' Cr') : '0');

      const detailsNote = (e.bill_details && e.bill_details.trim() && e.bill_details !== 'नया खाता सृजित')
        ? e.bill_details.trim()
        : '';

      return '<tr>' +
        // Column 1: Date (White Background with 'Latest' badge on top row)
        '<td style="border:1px solid #e5e7eb; padding:8px 6px; text-align:left; background:#ffffff; vertical-align:middle;">' +
        (isLatest ? '<div style="font-size:0.65rem; font-weight:800; color:#dc2626; line-height:1; margin-bottom:2px;">Latest</div>' : '') +
        '<div style="font-size:0.84rem; font-weight:600; color:#111827; white-space:nowrap;">' + dateFormatted + '</div>' +
        (detailsNote ? ('<div style="font-size:0.68rem; color:#6b7280; font-weight:500; margin-top:2px; line-height:1.2; word-break:break-word;">' + detailsNote + '</div>') : '') +
        '</td>' +
        // Column 2: Debit(-) (Signature Khatabook Light Pink Background #fdf2f2)
        '<td style="border:1px solid #e5e7eb; padding:8px 6px; text-align:right; background:#fdf2f2; vertical-align:middle; font-weight:600; color:#111827; font-size:0.86rem; white-space:nowrap;">' +
        (isGave ? amt.toLocaleString('hi-IN') : '') +
        '</td>' +
        // Column 3: Credit(+) (Signature Khatabook Light Green Background #f0fdf4)
        '<td style="border:1px solid #e5e7eb; padding:8px 6px; text-align:right; background:#f0fdf4; vertical-align:middle; font-weight:600; color:#111827; font-size:0.86rem; white-space:nowrap;">' +
        (!isGave ? amt.toLocaleString('hi-IN') : '') +
        '</td>' +
        // Column 4: Balance (White Background with red text if Dr)
        '<td style="border:1px solid #e5e7eb; padding:8px 6px; text-align:right; background:#ffffff; vertical-align:middle; font-weight:600; color:' + (bal > 0 ? '#b91c1c' : (bal < 0 ? '#15803d' : '#6b7280')) + '; font-size:0.84rem; white-space:nowrap;">' +
        balStr +
        '</td>' +
        '</tr>';
    }).join('');

    if (distNameEl) distNameEl.textContent = first.distributor_name || 'Avnish Mishra';
    if (distDetEl) {
      distDetEl.textContent = (first.distributor_mobile || '7049294111') + ' • ग्राहक: ' + (first.customer_name || 'साथी');
    }
    if (totDebEl) totDebEl.textContent = '₹' + totalGave.toLocaleString('hi-IN');
    if (totCredEl) totCredEl.textContent = '₹' + totalGot.toLocaleString('hi-IN');

    const net = totalGave - totalGot;
    const netMeaningEl = document.getElementById('kbPassbookNetBalanceMeaning');
    if (netBalEl) {
      if (net > 0) {
        netBalEl.textContent = '₹' + net.toLocaleString('hi-IN') + ' Dr';
        netBalEl.style.color = '#dc2626';
        if (netMeaningEl) {
          netMeaningEl.textContent = '(बाकी लेना है)';
          netMeaningEl.style.color = '#dc2626';
        }
      } else if (net < 0) {
        netBalEl.textContent = '₹' + Math.abs(net).toLocaleString('hi-IN') + ' Cr';
        netBalEl.style.color = '#15803d';
        if (netMeaningEl) {
          netMeaningEl.textContent = '(एडवांस जमा है)';
          netMeaningEl.style.color = '#15803d';
        }
      } else {
        netBalEl.textContent = '₹0';
        netBalEl.style.color = '#6b7280';
        if (netMeaningEl) {
          netMeaningEl.textContent = '(हिसाब चुकता)';
          netMeaningEl.style.color = '#6b7280';
        }
      }
    }

    if (dateRangeEl && sorted.length > 0) {
      const earliest = sorted[0].tx_date;
      const latest = sorted[sorted.length - 1].tx_date;

      dateRangeEl.textContent = '(' + formatFullDate(earliest) + ' - ' + formatFullDate(latest) + ')';
    }

    if (tableBody) tableBody.innerHTML = rowsHtml;

    // Referral Locking for viral growth
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref) {
      try {
        localStorage.setItem('AAROGYAM_REF_ID', ref);
        document.cookie = 'AAROGYAM_REF_ID=' + encodeURIComponent(ref) + ';path=/;max-age=31536000';
      } catch (_) { }
    }

    const modal = document.getElementById('kbPublicPassbookModal');
    if (modal) modal.style.display = 'flex';
  }

  function closePublicPassbookModal() {
    const modal = document.getElementById('kbPublicPassbookModal');
    if (modal) modal.style.display = 'none';
  }

  function callPassbookSupport() {
    const sMob = getUserMobile();
    window.location.href = 'tel:' + sMob;
  }

  function whatsappPassbookSupport() {
    const sMob = getUserMobile();
    const msg = `नमस्ते! मैं अपनी आरोग्यम खाता पासबुक के संबंध में संपर्क कर रहा हूँ।`;
    window.open(`https://api.whatsapp.com/send?phone=91${sMob}&text=${encodeURIComponent(msg)}`, '_blank');
  }

  function downloadPassbookPdf() {
    window.print();
  }

  function openCashbookModal() {
    alert('💵 दैनिक कैश बुक: आज कुल ₹' + (document.getElementById('kbSummaryDebit')?.textContent || '0') + ' का लेन-देन हुआ है।');
  }

  // Check URL Parameter ?k=XXXXXX or ?code=XXXXXX on page load
  function checkIncomingKhataShortCode() {
    try {
      const params = new URLSearchParams(window.location.search);
      const kCode = params.get('k') || params.get('code');
      if (kCode) {
        setTimeout(() => {
          openPublicPassbookByCode(kCode.trim());
        }, 500);
      }
    } catch (_) { }
  }


  // Instant Zero-Egress Auto-Lookup by Mobile Number in Khatabook (Diary -> Phonebook -> Khata -> Local Cache -> 1-Time Supabase)
  let kbLookupDebounceTimer = null;
  // Universal 10-Digit Mobile Sanitizer (+91, leading 0, spaces, dashes auto-clean)
  function sanitize10DigitMobile(raw) {
    if (!raw) return '';
    let str = String(raw).trim();
    let digits = str.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) {
      digits = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith('0')) {
      digits = digits.slice(1);
    } else if (digits.length > 10) {
      if (digits.startsWith('91') && digits.length === 12) {
        digits = digits.slice(2);
      } else {
        digits = digits.slice(-10);
      }
    }
    return digits.slice(0, 10);
  }

  function handleMobileInputSanitize(inputEl) {
    if (!inputEl) return '';
    const raw = inputEl.value || '';
    if (!raw) return '';
    const clean = sanitize10DigitMobile(raw);
    if (/\D/.test(raw) || (raw.startsWith('0') && raw.length > 1) || raw.length > 10 || (clean.length === 10 && raw !== clean)) {
      inputEl.value = clean;
    }
    return clean;
  }

  async function handleKbMobileAutoLookup(val, el) {
    const inputEl = el || document.getElementById('kbPartyMobile');
    const clean = handleMobileInputSanitize(inputEl) || sanitize10DigitMobile(val);
    const hintEl = document.getElementById('kbMobileLookupHint');
    const nameInput = document.getElementById('kbPartyName');
    const placeInput = document.getElementById('kbPartyPlace');

    if (clean.length !== 10) {
      if (hintEl) hintEl.style.display = 'none';
      return;
    }

    // --- ZERO-EGRESS LOCAL STORES (100% Offline / 0ms) ---
    // 1. Search Local Diary
    const diary = getLocalDiaryEntries();
    let match = diary.find(e => (e.mobile || '').replace(/\D/g, '').slice(-10) === clean);

    // 2. Search Phonebook Cache
    if (!match) {
      try {
        const pb = JSON.parse(localStorage.getItem('AI_PHONEBOOK_CACHE') || '[]');
        match = pb.find(p => (p.mobile || '').replace(/\D/g, '').slice(-10) === clean);
      } catch (_) { }
    }

    // 3. Search Khatabook Entries
    if (!match) {
      const kb = getKbEntries();
      const kbMatch = kb.find(e => (e.customer_mobile || '').replace(/\D/g, '').slice(-10) === clean);
      if (kbMatch) {
        match = { name: kbMatch.customer_name, place: kbMatch.customer_place };
      }
    }

    // 4. Search Local Profiles Lookup Cache
    if (!match) {
      try {
        const profCache = JSON.parse(localStorage.getItem('AI_PROFILE_LOOKUP_CACHE') || '{}');
        if (profCache[clean]) {
          match = profCache[clean];
        }
      } catch (_) { }
    }

    // If found locally, immediately populate UI with ZERO NETWORK CALLS (0 Egress)
    if (match && match.name) {
      if (nameInput) nameInput.value = match.name;
      if (placeInput && match.place) {
        placeInput.value = match.place;
        const detailsEl = placeInput.closest('details');
        if (detailsEl) detailsEl.open = true;
      }
      if (hintEl) {
        hintEl.style.display = 'block';
        hintEl.style.background = '#f0fdf4';
        hintEl.style.color = '#15803d';
        hintEl.style.border = '1px solid #bbf7d0';
        const badge = match.is_registered_member ? '🌟 आरोग्यम रजिस्टर्ड सदस्य:' : '✅ खाता मिला:';
        hintEl.innerHTML = `${badge} <b>${match.name}</b> ${match.place ? '(' + match.place + ')' : ''} — नाम स्वतः लोड हुआ!`;
      }
      return;
    }

    // --- DEBOUNCED 1-TIME SUPABASE PROFILES LOOKUP (Zero Egress Spike) ---
    if (kbLookupDebounceTimer) clearTimeout(kbLookupDebounceTimer);
    kbLookupDebounceTimer = setTimeout(async () => {
      const client = window.dbClient || window.supabaseClient || (window.supabase && typeof window.supabase.from === 'function' ? window.supabase : null);
      if (!client) return;

      try {
        const { data, error } = await client
          .from('profiles')
          .select('full_name, mobile, district, address')
          .eq('mobile', clean)
          .limit(1);

        let liveMatch = null;
        if (!error && data && data.length > 0 && data[0].full_name) {
          liveMatch = {
            name: data[0].full_name,
            place: data[0].district || data[0].address || '',
            is_registered_member: true
          };
        } else {
          // Check with +91 prefix
          const { data: data91 } = await client
            .from('profiles')
            .select('full_name, mobile, district, address')
            .eq('mobile', '+91' + clean)
            .limit(1);
          if (data91 && data91.length > 0 && data91[0].full_name) {
            liveMatch = {
              name: data91[0].full_name,
              place: data91[0].district || data91[0].address || '',
              is_registered_member: true
            };
          }
        }

        // Cache result locally so this number is NEVER queried again across the entire session
        try {
          const profCache = JSON.parse(localStorage.getItem('AI_PROFILE_LOOKUP_CACHE') || '{}');
          profCache[clean] = liveMatch || { not_found: true };
          localStorage.setItem('AI_PROFILE_LOOKUP_CACHE', JSON.stringify(profCache));
        } catch (_) { }

        if (liveMatch && liveMatch.name) {
          if (nameInput) nameInput.value = liveMatch.name;
          if (placeInput && liveMatch.place) {
            placeInput.value = liveMatch.place;
            const detailsEl = placeInput.closest('details');
            if (detailsEl) detailsEl.open = true;
          }
          if (hintEl) {
            hintEl.style.display = 'block';
            hintEl.style.background = '#f0fdf4';
            hintEl.style.color = '#15803d';
            hintEl.style.border = '1px solid #bbf7d0';
            hintEl.innerHTML = `🌟 आरोग्यम रजिस्टर्ड सदस्य: <b>${liveMatch.name}</b> ${liveMatch.place ? '(' + liveMatch.place + ')' : ''} — नाम स्वतः लोड हुआ!`;
          }
        } else {
          if (hintEl) {
            hintEl.style.display = 'block';
            hintEl.style.background = '#f8fafc';
            hintEl.style.color = '#475569';
            hintEl.style.border = '1px solid #cbd5e1';
            hintEl.innerHTML = 'ℹ️ नया ग्राहक/नंबर: नाम नीचे दर्ज करें।';
          }
        }
      } catch (err) {
        console.warn('Profile auto-lookup notice:', err);
      }
    }, 280);
  }

  // Open & Close Edit Party Modal
  function openEditPartyModal() {
    if (!activeKbCustomer) return;
    const nameInput = document.getElementById('kbEditPartyName');
    const placeInput = document.getElementById('kbEditPartyPlace');
    const radios = document.getElementsByName('kbEditPartyTypeRadio');

    if (nameInput) nameInput.value = activeKbCustomer.name || '';
    if (placeInput) placeInput.value = activeKbCustomer.place || '';
    for (const r of radios) {
      r.checked = (r.value === activeKbCustomer.party_type);
    }

    const modal = document.getElementById('kbEditPartyModal');
    if (modal) modal.style.display = 'flex';
  }

  function closeEditPartyModal() {
    const modal = document.getElementById('kbEditPartyModal');
    if (modal) modal.style.display = 'none';
  }

  // Handle Edit Party Submit
  function handleKbEditPartySubmit(e) {
    e.preventDefault();
    if (!activeKbCustomer) return;
    const newName = (document.getElementById('kbEditPartyName')?.value || '').trim();
    const newPlace = (document.getElementById('kbEditPartyPlace')?.value || '').trim();
    const radios = document.getElementsByName('kbEditPartyTypeRadio');
    let newType = 'customer';
    for (const r of radios) {
      if (r.checked) { newType = r.value; break; }
    }

    if (!newName) {
      alert('कृपया मान्य पार्टी नाम भरें!');
      return;
    }

    let entries = getKbEntries();
    entries.forEach(item => {
      if (item.customer_mobile === activeKbCustomer.mobile) {
        item.customer_name = newName;
        item.customer_place = newPlace;
        item.party_type = newType;
      }
    });
    saveKbEntries(entries);

    // Update activeKbCustomer
    activeKbCustomer.name = newName;
    activeKbCustomer.place = newPlace;
    activeKbCustomer.party_type = newType;

    closeEditPartyModal();
    renderKhatabookPro();
    openCustomerLedger(activeKbCustomer.mobile);
    alert('✅ पार्टी विवरण सफलतापूर्वक अपडेट हो गया!');
  }

  // Delete Entire Customer Account & All Transactions
  function deleteCurrentKbCustomer() {
    if (!activeKbCustomer) return;
    const confirmed = confirm(`⚠️ क्या आप "${activeKbCustomer.name}" का पूरा खाता और सभी लेन-देन डिलीट करना चाहते हैं?\n\nयह क्रिया वापस नहीं हो सकती!`);
    if (!confirmed) return;

    const targetName = activeKbCustomer.name;
    const targetMob = activeKbCustomer.mobile;
    let entries = getKbEntries();
    entries = entries.filter(item =>
      item.customer_mobile !== targetMob &&
      item.distributor_mobile !== targetMob &&
      item.customer_name !== targetName
    );
    saveKbEntries(entries);
    try { const myMob = getUserMobile(); if (myMob) sessionStorage.removeItem('AI_KB_SYNC_TS_' + myMob); } catch (_) { }

    // Delete from Supabase in background
    const client = getActiveDbClient();
    if (client && typeof client.from === 'function') {
      client
        .from('khatabook_entries')
        .delete()
        .or(`customer_mobile.eq.${targetMob},distributor_mobile.eq.${targetMob}`)
        .then(() => console.log('Deleted customer from Supabase'))
        .catch(err => console.warn('Supabase delete error:', err));
    }

    closeCustomerLedgerModal();
    renderKhatabookPro();
    alert(`✅ "${activeKbCustomer.name}" का खाता और हिसाब डिलीट कर दिया गया!`);
  }

  // Delete Single Transaction
  function deleteKbTransaction(txId) {
    if (!txId) return;
    const confirmed = confirm('क्या आप इस लेन-देन को डिलीट करना चाहते हैं?');
    if (!confirmed) return;

    let entries = getKbEntries();
    entries = entries.filter(e => e.id !== txId);
    saveKbEntries(entries);
    try { const myMob = getUserMobile(); if (myMob) sessionStorage.removeItem('AI_KB_SYNC_TS_' + myMob); } catch (_) { }

    // Delete from Supabase
    const client = getActiveDbClient();
    if (client && typeof client.from === 'function') {
      client
        .from('khatabook_entries')
        .delete()
        .eq('id', txId)
        .then(() => console.log('Transaction deleted from cloud'))
        .catch(err => console.warn('Supabase delete tx error:', err));
    }

    if (activeKbCustomer) {
      openCustomerLedger(activeKbCustomer.mobile);
    }
    renderKhatabookPro();
  }


  // Universal Android & Mobile Hardware Back Button Handler for Modals
  window.addEventListener('popstate', function (e) {
    const modalIds = [
      'kbAddPartyModal',
      'kbCustomerLedgerModal',
      'kbAddTxModal',
      'kbPublicPassbookModal',
      'kbEditPartyModal',
      'diaryContactPickerModal',
      'smartETailerTutorialModal',
      'callRemarkModal'
    ];
    modalIds.forEach(id => {
      const el = document.getElementById(id);
      if (el && el.style.display !== 'none' && el.style.display !== '') {
        el.style.display = 'none';
      }
    });
  });


  const WATCH_MODAL_PAGE_SIZE = 15;
  const watchModalState = {
    achieved: { page: 1, search: '', addOpen: false, addQuery: '', selected: null, searchHits: [] },
    target: { page: 1, search: '', addOpen: false, addQuery: '', selected: null, searchHits: [] }
  };

  function collectWatchModalItems(mode) {
    const entries = getLocalDiaryEntries();
    const unified = getUnifiedRadarMetrics(entries);
    const cloudSnap = unified.cloudSnap || {};
    const netApi = window.AarogyamTeamNetwork;
    const byMob = new Map();
    const allLoadedNodes = (netApi && typeof netApi.getAllLoadedNetworkNodes === 'function')
      ? netApi.getAllLoadedNetworkNodes()
      : (Array.isArray(cloudSnap.direct_children) ? cloudSnap.direct_children : []);
    const serverContributors = Array.isArray(cloudSnap.achieved_contributors) ? cloudSnap.achieved_contributors : [];

    // Trigger silent background tree fetch once if multi-level nodes are not yet hydrated
    if (!collectWatchModalItems._hydrating && allLoadedNodes.length <= 2 && netApi && typeof netApi.getNetworkMembersForFollowupAndTodo === 'function') {
      collectWatchModalItems._hydrating = true;
      netApi.getNetworkMembersForFollowupAndTodo(false)
        .then(list => {
          if (Array.isArray(list)) cachedNetworkFollowupList = list;
          ['achieved', 'target'].forEach(m => {
            const modalEl = document.getElementById(m === 'achieved' ? 'achievedBreakdownModal' : 'allocatedTargetsModal');
            if (modalEl && modalEl.style.display === 'flex') renderWatchCrossCheckModal(m);
          });
        })
        .catch(() => {})
        .finally(() => { collectWatchModalItems._hydrating = false; });
    }

    const pushNet = (row) => {
      const mMob = sanitize10DigitMobile(row?.member_mobile);
      if (mMob.length !== 10) return;
      const selfA = Math.max(0, Number(row.self_achieved) || 0);
      const consA = Math.max(0, Number(row.consumer_achieved) || 0);
      const ownA = selfA + consA;
      const branchA = netApi && typeof netApi.getTeamOnlyAchievementAmount === 'function'
        ? Math.max(ownA, netApi.getTeamOnlyAchievementAmount(row))
        : ownA;
      const workT = netApi && typeof netApi.getWorkingTargetAmount === 'function'
        ? netApi.getWorkingTargetAmount(row)
        : ((Number(row.self_target) || 0) + (Number(row.consumer_target) || 0) + (Number(row.team2_target) || 0));
      const propT = Math.max(0, Number(row.assigned_by_upline_target) || 0);
      const effT = Math.max(workT, propT);
      const rootSide = row._root_side || row.root_side || (row.team_side === 'team_2' ? 'team_2' : 'team_1');
      const isT2Watch = row._watch_path === true || rootSide === 'team_2';
      const watchT = netApi && typeof netApi.getWatchTargetAmount === 'function'
        ? netApi.getWatchTargetAmount(row)
        : effT;

      if (mode === 'achieved' && ownA <= 0) return;
      if (mode === 'target' && effT <= 0 && watchT <= 0) return;

      const prev = byMob.get(mMob) || {};
      byMob.set(mMob, {
        id: 'net_' + mMob,
        name: row.member_name || prev.name || mMob,
        mobile: mMob,
        cid: row.company_distributor_id || prev.cid || '',
        depth: Number(row._depth || row.depth_num) || prev.depth || 0,
        is_network: true,
        is_t2_watch: isT2Watch,
        selfA: Math.max(selfA, prev.selfA || 0),
        consA: Math.max(consA, prev.consA || 0),
        achievedAmt: mode === 'achieved' ? Math.max(ownA, prev.achievedAmt || 0) : Math.max(branchA, prev.achievedAmt || 0),
        targetAmt: Math.max(effT, prev.targetAmt || 0),
        proposedAmt: Math.max(propT, prev.proposedAmt || 0),
        watchTargetAmt: Math.max(watchT, prev.watchTargetAmt || 0),
        startDate: row.target_start_date || prev.startDate || '',
        endDate: row.target_end_date || prev.endDate || '',
        activity_log: prev.activity_log || []
      });
    };

    if (mode === 'achieved') serverContributors.forEach(pushNet);
    allLoadedNodes.forEach(pushNet);

    (Array.isArray(cachedNetworkFollowupList) ? cachedNetworkFollowupList : []).forEach(c => {
      const mMob = sanitize10DigitMobile(c?.mobile);
      if (mMob.length !== 10) return;
      const selfA = Math.max(0, Number(c.self_achieved) || 0);
      const consA = Math.max(0, Number(c.consumer_achieved) || 0);
      const ownA = selfA + consA;
      const tA = Math.max(Number(c.target_amount) || 0, Number(c.proposed_target) || 0);
      if (mode === 'achieved' && ownA <= 0) return;
      if (mode === 'target' && tA <= 0 && (Number(c.watch_target_amount) || 0) <= 0) return;
      if (!byMob.has(mMob)) {
        byMob.set(mMob, {
          id: 'net_' + mMob,
          name: c.name || mMob,
          mobile: mMob,
          cid: c.cid || '',
          depth: Number(c.depth) || 0,
          is_network: true,
          is_t2_watch: c.watch_eligible === true || c.root_side === 'team_2',
          selfA,
          consA,
          achievedAmt: mode === 'achieved' ? ownA : Math.max(ownA, Number(c.achieved_amount) || 0),
          targetAmt: tA,
          proposedAmt: Number(c.proposed_target) || 0,
          watchTargetAmt: Number(c.watch_target_amount) || tA,
          startDate: c.target_start_date || '',
          endDate: c.target_end_date || '',
          activity_log: []
        });
      }
    });

    // Attach activity logs & own Diary/Consumer entries (never double-counting network members)
    const netMobSet = new Set(allLoadedNodes.map(n => sanitize10DigitMobile(n.member_mobile)).filter(m => m.length === 10));
    let consumerAllocSum = 0;
    let consumerCount = 0;
    entries.forEach(e => {
      const eMob = sanitize10DigitMobile(e?.mobile);
      if (eMob.length === 10 && byMob.has(eMob)) {
        if (Array.isArray(e.activity_log)) byMob.get(eMob).activity_log = e.activity_log;
        return;
      }
      if (!e || e.is_side_diary || e.is_network_member || e.promoted_to_team || e.type === 'team') return;
      if (eMob.length === 10 && netMobSet.has(eMob)) return;
      const eTgt = Math.max(0, Number(e.target_amount) || 0);
      const eAch = Math.max(0, Number(e.achieved_amount) || 0);
      if (eTgt > 0) {
        consumerAllocSum += eTgt;
        consumerCount++;
      }
      if (mode === 'achieved' && eAch <= 0) return;
      if (mode === 'target' && eTgt <= 0) return;
      byMob.set(eMob || ('diary_' + String(e.id || Math.random())), {
        id: String(e.id || eMob),
        name: e.name || eMob || 'किसान/ग्राहक',
        mobile: eMob,
        cid: '',
        depth: 0,
        place: e.place || '',
        need: formatNeedBadge(e.need),
        is_network: false,
        is_t2_watch: true,
        selfA: 0,
        consA: eAch,
        achievedAmt: eAch,
        targetAmt: eTgt,
        proposedAmt: 0,
        watchTargetAmt: eTgt,
        startDate: e.target_start_date || '',
        endDate: e.target_end_date || '',
        activity_log: Array.isArray(e.activity_log) ? e.activity_log : []
      });
    });

    const list = Array.from(byMob.values());
    list.sort((a, b) => {
      const aStar = isContactStarred(a.id, a.mobile) ? 1 : 0;
      const bStar = isContactStarred(b.id, b.mobile) ? 1 : 0;
      if (bStar !== aStar) return bStar - aStar;
      return mode === 'achieved'
        ? (b.achievedAmt - a.achievedAmt)
        : (b.targetAmt - a.targetAmt);
    });

    return { list, entries, unified, consumerAllocSum, consumerCount };
  }

  function renderWatchCrossCheckModal(mode) {
    const isAch = mode !== 'target';
    const mKey = isAch ? 'achieved' : 'target';
    const state = watchModalState[mKey];
    const modalId = isAch ? 'achievedBreakdownModal' : 'allocatedTargetsModal';

    let modal = document.getElementById(modalId);
    if (!modal) {
      modal = document.createElement('div');
      modal.id = modalId;
      modal.className = 'game-modal-overlay';
      modal.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(15,23,42,0.82); backdrop-filter:blur(3px); z-index:2147483640; align-items:center; justify-content:center; padding:10px; box-sizing:border-box;';
      document.body.appendChild(modal);
    }

    const { list, unified, consumerAllocSum, consumerCount } = collectWatchModalItems(mKey);
    const st = unified.cloudTargetObj || {};
    const masterTarget = unified.masterTarget;
    const contactAchieved = unified.retailAchieved;
    const manualAchieved = Number(st.self_achieved) || (Number(unified.radarTargets?.salesAchieved) || 0);
    const workingTeamAchieved = unified.cloudT2Ach || 0;
    const powerTeamAchieved = unified.cloudT1Ach || 0;
    const totalAchieved = unified.totalAchieved;
    const overallPct = masterTarget > 0 ? Math.round((totalAchieved / masterTarget) * 100) : 0;

    // Distinct theme palettes (Watch 1 = Emerald Green, Watch 2 = Royal Blue)
    const theme = isAch ? {
      grad: 'linear-gradient(135deg,#064e3b,#15803d)',
      border: '#16a34a',
      accent: '#15803d',
      softBg: '#ecfdf5',
      title: `🔍 वास्तविक प्राप्ति व क्रॉस-चेक (${list.length})`,
      sub: 'किस-किस ने कितना अचीव किया • 15 प्रति पेज',
      heroLabel: 'कुल Watch वास्तविक प्राप्ति',
      heroVal: `₹${totalAchieved.toLocaleString('hi-IN')} (${overallPct}%)`,
      listTitle: '👥 अचीवमेंट करने वाले सदस्य/ग्राहक'
    } : {
      grad: 'linear-gradient(135deg,#1e3a8a,#1d4ed8)',
      border: '#2563eb',
      accent: '#1d4ed8',
      softBg: '#eff6ff',
      title: `🎯 आवंटित टारगेट व क्रॉस-चेक (${list.length})`,
      sub: 'किस-किस को कितना टारगेट मिला • 15 प्रति पेज',
      heroLabel: 'कुल आवंटित टारगेट (Watch)',
      heroVal: `₹${unified.allocatedTarget.toLocaleString('hi-IN')} / ₹${masterTarget.toLocaleString('hi-IN')}`,
      listTitle: '📋 टारगेट आवंटित सदस्य/ग्राहक'
    };

    // Apply Search Filter inside Modal
    const q = String(state.search || '').trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    const filtered = q.length > 0
      ? list.filter(c =>
          (c.name || '').toLowerCase().includes(q) ||
          (c.cid || '').toLowerCase().includes(q) ||
          (c.mobile || '').includes(q) ||
          (qDigits.length >= 3 && (c.mobile || '').includes(qDigits))
        )
      : list;

    const totalItems = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / WATCH_MODAL_PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;
    const slice = filtered.slice((state.page - 1) * WATCH_MODAL_PAGE_SIZE, state.page * WATCH_MODAL_PAGE_SIZE);

    const escM = (v) => String(v || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    const summaryBoxesHtml = isAch ? `
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:9px;">
        <div style="background:#f0fdf4; border:1.5px solid #86efac; border-radius:8px; padding:7px 9px;">
          <div style="color:#15803d; font-size:0.72rem; font-weight:800;">🛍️ डायरी / Retail</div>
          <strong style="color:#15803d; font-size:0.96rem;">₹${contactAchieved.toLocaleString('hi-IN')}</strong>
        </div>
        <div style="background:#faf5ff; border:1.5px solid #d8b4fe; border-radius:8px; padding:7px 9px;">
          <div style="color:#7e22ce; font-size:0.72rem; font-weight:800;">⚡ Team 2 Working</div>
          <strong style="color:#7e22ce; font-size:0.96rem;">₹${workingTeamAchieved.toLocaleString('hi-IN')}</strong>
        </div>
        <div style="background:#fffbeb; border:1.5px solid #fcd34d; border-radius:8px; padding:7px 9px;">
          <div style="color:#92400e; font-size:0.72rem; font-weight:800;">💪 T1 Power (अलग)</div>
          <strong style="color:#b45309; font-size:0.94rem;">₹${powerTeamAchieved.toLocaleString('hi-IN')}</strong>
        </div>
        <div style="background:#eff6ff; border:1.5px solid #bfdbfe; border-radius:8px; padding:7px 9px;">
          <div style="color:#0052cc; font-size:0.72rem; font-weight:800;">✍️ स्वयं दर्ज</div>
          <strong style="color:#0052cc; font-size:0.94rem;">₹${manualAchieved.toLocaleString('hi-IN')}</strong>
        </div>
      </div>
    ` : `
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:9px;">
        <div style="background:#eff6ff; border:1.5px solid #93c5fd; border-radius:8px; padding:7px 9px;">
          <div style="color:#1d4ed8; font-size:0.72rem; font-weight:800;">⚡ Team 2 Watch</div>
          <strong style="color:#1e3a8a; font-size:0.96rem;">₹${unified.cloudT2Target.toLocaleString('hi-IN')}</strong>
        </div>
        <div style="background:#f0fdf4; border:1.5px solid #86efac; border-radius:8px; padding:7px 9px;">
          <div style="color:#15803d; font-size:0.72rem; font-weight:800;">🛍️ Retail (${consumerCount} में बंटा)</div>
          <strong style="color:#15803d; font-size:0.96rem;">₹${consumerAllocSum.toLocaleString('hi-IN')} / ₹${unified.retailTarget.toLocaleString('hi-IN')}</strong>
        </div>
        <div style="background:#fffbeb; border:1.5px solid #fcd34d; border-radius:8px; padding:7px 9px;">
          <div style="color:#92400e; font-size:0.72rem; font-weight:800;">💪 T1 Power (अलग)</div>
          <strong style="color:#b45309; font-size:0.94rem;">₹${unified.cloudT1Target.toLocaleString('hi-IN')}</strong>
        </div>
        <div style="background:#f8fafc; border:1.5px solid #cbd5e1; border-radius:8px; padding:7px 9px;">
          <div style="color:#334155; font-size:0.72rem; font-weight:800;">⏳ Retail आवंटन बाकी</div>
          <strong style="color:${unified.retailUnallocated > 0 ? '#b45309' : '#15803d'}; font-size:0.94rem;">₹${unified.retailUnallocated.toLocaleString('hi-IN')}</strong>
        </div>
      </div>
    `;

    const sel = state.selected;
    const addBoxHtml = state.addOpen ? `
      <div style="background:${theme.softBg}; border:1.5px solid ${theme.border}; border-radius:10px; padding:9px 10px; margin-bottom:10px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <strong style="font-size:0.80rem; color:${theme.accent};">➕ टीम साथी / संपर्क खोजकर टारगेट व अचीव डालें</strong>
          <button type="button" onclick="window.AarogyamETailer.toggleWatchModalAdd('${mKey}')" style="background:transparent;border:none;color:#dc2626;font-weight:900;cursor:pointer;font-size:0.82rem;">✕ बंद</button>
        </div>
        <input type="text" id="wmAddSearch_${mKey}" value="${escM(state.addQuery)}" placeholder="🔍 नाम, मोबाइल या Netsurf ID लिखें..."
          oninput="window.AarogyamETailer.handleWatchModalAddSearch('${mKey}', this.value)"
          style="width:100%;padding:7px 9px;border:1.5px solid ${theme.border};border-radius:8px;font-size:0.82rem;font-weight:700;box-sizing:border-box;margin-bottom:6px;background:#fff;">
        <div id="wmAddResults_${mKey}">${renderWatchModalAddSearchHits(mKey)}</div>
        ${sel ? `
          <div style="background:#fff;border:1.5px solid ${theme.border};border-radius:8px;padding:8px 9px;margin-top:6px;">
            <div style="font-size:0.80rem;font-weight:900;color:#0f172a;margin-bottom:6px;">
              ✅ चयनित: ${escM(sel.name)} ${sel.cid ? `(${escM(sel.cid)})` : ''} • 📱 ${escM(sel.mobile)}
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;">
              <div>
                <label style="display:block;font-size:0.70rem;font-weight:800;color:#0052cc;margin-bottom:2px;">🎯 टारगेट (₹):</label>
                <input type="number" min="0" id="wmAddTgt_${mKey}" value="${sel.targetAmt || ''}" placeholder="₹ 0"
                  style="width:100%;padding:6px 8px;border:1.5px solid #2563eb;border-radius:6px;font-weight:800;font-size:0.86rem;box-sizing:border-box;">
              </div>
              <div>
                <label style="display:block;font-size:0.70rem;font-weight:800;color:#15803d;margin-bottom:2px;">🏆 अचीव (₹):</label>
                <input type="number" min="0" id="wmAddAch_${mKey}" value="${sel.achievedAmt || ''}" placeholder="₹ 0"
                  style="width:100%;padding:6px 8px;border:1.5px solid #16a34a;border-radius:6px;font-weight:800;font-size:0.86rem;box-sizing:border-box;">
              </div>
            </div>
            <div style="font-size:0.68rem;color:#475569;font-weight:700;margin-bottom:6px;">
              ${isAch ? 'ℹ️ यदि केवल टारगेट डालेंगे (अचीव 0) तो टारगेट Watch 2 में सेव होगा और अचीव सूची में नहीं दिखेगा। अचीव डालने पर यहाँ जुड़ जाएगा।' : 'ℹ️ सेव करते ही नया टारगेट व अचीव Watch व क्लाउड में तुरंत अपडेट हो जाएगा।'}
            </div>
            <button type="button" onclick="window.AarogyamETailer.saveWatchModalQuickAdd('${mKey}')"
              style="width:100%;background:${theme.accent};color:#fff;border:none;padding:8px;border-radius:7px;font-weight:900;font-size:0.84rem;cursor:pointer;">
              💾 क्लाउड में सेव करें
            </button>
          </div>
        ` : ''}
      </div>
    ` : '';

    const cardsHtml = slice.length === 0
      ? `<div style="background:#f8fafc;border:1.5px dashed #cbd5e1;border-radius:10px;padding:14px;text-align:center;font-size:0.80rem;font-weight:700;color:#475569;">
          ${q ? 'खोज से मिलता कोई सदस्य नहीं मिला।' : (isAch ? 'अभी किसी साथी या ग्राहक का अचीवमेंट दर्ज नहीं है।' : 'अभी किसी साथी या ग्राहक पर टारगेट आवंटित नहीं है।')}
        </div>`
      : slice.map(c => {
          const cId = c.id || sanitize10DigitMobile(c.mobile) || '';
          const isStarred = isContactStarred(cId, c.mobile);
          const initial = (c.name || 'स').trim().charAt(0);
          const pctC = c.targetAmt > 0 ? Math.min(999, Math.round((c.achievedAmt / c.targetAmt) * 100)) : 0;
          const remC = Math.max(0, c.targetAmt - c.achievedAmt);
          const legBadge = c.is_network
            ? (c.is_t2_watch
              ? `<span style="background:#dbeafe;color:#1d4ed8;padding:1.5px 6px;border-radius:5px;font-size:0.66rem;font-weight:900;">⚡ Team 2 Watch</span>`
              : `<span style="background:#fef3c7;color:#92400e;padding:1.5px 6px;border-radius:5px;font-size:0.66rem;font-weight:900;">💪 T1 Power (अलग)</span>`)
            : `<span style="background:#dcfce7;color:#15803d;padding:1.5px 6px;border-radius:5px;font-size:0.66rem;font-weight:900;">🛍️ Retail / ग्राहक</span>`;
          const remarkJs = c.is_network
            ? `if(window.AarogyamTeamNetwork){window.AarogyamTeamNetwork.openMemberDetailModal('${escM(c.mobile)}');}else{window.AarogyamETailer.openCallRemarkModalForContact('${escM(cId)}','${escM(c.mobile)}');}`
            : `window.AarogyamETailer.openRemarkAndPlanModal('${escM(cId)}','${escM(c.mobile)}')`;
          const waJs = c.is_network
            ? `if(window.AarogyamTeamNetwork){window.AarogyamTeamNetwork.sendMemberTargetWhatsApp('${escM(c.mobile)}');}else{window.AarogyamETailer.shareTargetForContactOnWhatsApp('${escM(cId)}','${escM(c.mobile)}');}`
            : `window.AarogyamETailer.openUnifiedCardWhatsApp('${escM(cId)}','${escM(c.mobile)}')`;

          return `
            <div class="caller-contact-card" style="background:#ffffff;border:1.5px solid #cbd5e1;border-left:4px solid ${isAch ? (c.is_t2_watch ? '#16a34a' : '#d97706') : theme.border};border-radius:11px;padding:9px 10px;margin-bottom:8px;">
              <div style="display:flex;align-items:flex-start;gap:9px;">
                <div style="width:36px;height:36px;border-radius:50%;background:${theme.softBg};color:${theme.accent};border:1.5px solid ${theme.border};display:flex;align-items:center;justify-content:center;font-weight:900;font-size:0.94rem;flex-shrink:0;">
                  ${isStarred ? '⭐' : escM(initial)}
                </div>
                <div style="min-width:0;flex:1;">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
                    <div style="font-weight:900;font-size:0.88rem;color:#0f172a;display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                      <span>${escM(c.name)}</span>
                      ${c.cid ? `<span style="font-size:0.68rem;background:#f1f5f9;color:#0369a1;padding:1px 5px;border-radius:5px;border:1px solid #cbd5e1;">${escM(c.cid)}</span>` : ''}
                      ${legBadge}
                    </div>
                    <button type="button" onclick="window.AarogyamETailer.toggleStarContact('${escM(cId)}','${escM(c.mobile)}');window.AarogyamETailer.renderWatchCrossCheckModal('${mKey}');"
                      style="background:${isStarred ? '#fef3c7' : '#f8fafc'};border:1px solid #cbd5e1;border-radius:6px;width:26px;height:26px;font-size:0.82rem;cursor:pointer;flex-shrink:0;">${isStarred ? '⭐' : '☆'}</button>
                  </div>
                  <div style="font-size:0.72rem;color:#475569;font-weight:700;margin-top:2px;">
                    📱 ${escM(c.mobile || '-')} ${c.depth > 0 ? `• L${c.depth}` : (c.place ? `• ${escM(c.place)}` : '')}
                  </div>
                  <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:0.74rem;font-weight:900;margin-top:4px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:4px 7px;">
                    <span style="color:#15803d;">🏆 अचीव: ₹${c.achievedAmt.toLocaleString('hi-IN')}</span>
                    <span style="color:#0052cc;">🎯 लक्ष्य: ₹${c.targetAmt.toLocaleString('hi-IN')} (${pctC}%)</span>
                    ${!isAch ? `<span style="color:${remC > 0 ? '#c2410c' : '#15803d'};">⏳ बाकी: ₹${remC.toLocaleString('hi-IN')}</span>` : ''}
                  </div>
                </div>
              </div>
              ${buildUnifiedCardActionBar({
                contactId: cId,
                mobile: c.mobile || '',
                historyCount: Array.isArray(c.activity_log) ? c.activity_log.length : 0,
                remarkJs,
                waJs
              })}
            </div>
          `;
        }).join('');

    const pagerHtml = totalPages > 1 ? `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:8px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:9px;padding:7px 10px;">
        <button type="button" onclick="window.AarogyamETailer.setWatchModalPage('${mKey}', ${state.page - 1})" ${state.page <= 1 ? 'disabled' : ''}
          style="background:${state.page <= 1 ? '#e2e8f0' : '#0f172a'};color:${state.page <= 1 ? '#94a3b8' : '#fff'};border:none;padding:6px 10px;border-radius:7px;font-size:0.74rem;font-weight:900;cursor:pointer;">⬅️ पिछला 15</button>
        <span style="font-size:0.74rem;font-weight:900;color:#334155;">पेज ${state.page} / ${totalPages} (कुल ${totalItems})</span>
        <button type="button" onclick="window.AarogyamETailer.setWatchModalPage('${mKey}', ${state.page + 1})" ${state.page >= totalPages ? 'disabled' : ''}
          style="background:${state.page >= totalPages ? '#e2e8f0' : '#0f172a'};color:${state.page >= totalPages ? '#94a3b8' : '#fff'};border:none;padding:6px 10px;border-radius:7px;font-size:0.74rem;font-weight:900;cursor:pointer;">अगला 15 ➡️</button>
      </div>
    ` : `<div style="font-size:0.70rem;color:#64748b;font-weight:700;text-align:center;margin-top:4px;">कुल ${totalItems} रिकॉर्ड दिख रहे हैं (15 प्रति पेज)</div>`;

    // Preserve active input focus if re-rendering while typing
    const activeId = document.activeElement ? document.activeElement.id : '';
    const activePos = document.activeElement && typeof document.activeElement.selectionStart === 'number'
      ? document.activeElement.selectionStart : null;

    modal.innerHTML = `
      <div style="background:#ffffff; border:2px solid ${theme.border}; border-radius:15px; width:100%; max-width:500px; max-height:min(90vh,90dvh); display:flex; flex-direction:column; overflow:hidden; color:#0f172a; box-shadow:0 20px 50px rgba(0,0,0,0.45); font-family:inherit; box-sizing:border-box;">
        <div style="background:${theme.grad}; color:#ffffff; padding:11px 14px; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-shrink:0;">
          <div style="min-width:0;">
            <div style="font-size:0.98rem; font-weight:900; line-height:1.25;">${theme.title}</div>
            <div style="font-size:0.70rem; color:rgba(255,255,255,0.85); font-weight:700;">${theme.sub}</div>
          </div>
          <button type="button" onclick="window.AarogyamETailer.${isAch ? 'closeAchievedBreakdownModal' : 'closeAllocatedTargetsModal'}()"
            style="background:#dc2626; border:1.5px solid #ffffff; color:#ffffff; font-weight:900; width:30px; height:30px; border-radius:50%; cursor:pointer; flex-shrink:0;">✕</button>
        </div>

        <div style="overflow-y:auto; padding:11px 12px; flex:1;" id="wmScroll_${mKey}">
          ${summaryBoxesHtml}

          <div style="background:#0f172a; color:#fff; border-radius:9px; padding:8px 11px; display:flex; justify-content:space-between; align-items:center; margin-bottom:9px;">
            <span style="font-size:0.76rem; color:#cbd5e1; font-weight:800;">${theme.heroLabel}</span>
            <strong style="font-size:1.05rem; color:${isAch ? '#4ade80' : '#fde047'};">${theme.heroVal}</strong>
          </div>

          <div style="display:flex; gap:6px; align-items:center; margin-bottom:8px;">
            <input type="text" id="wmSearch_${mKey}" value="${escM(state.search)}" placeholder="🔍 सूची में नाम, मोबाइल या ID खोजें..."
              oninput="window.AarogyamETailer.setWatchModalSearch('${mKey}', this.value)"
              style="flex:1; min-width:0; padding:7px 9px; border:1.5px solid ${theme.border}; border-radius:8px; font-size:0.80rem; font-weight:700; box-sizing:border-box;">
            <button type="button" onclick="window.AarogyamETailer.toggleWatchModalAdd('${mKey}')"
              style="background:${state.addOpen ? '#0f172a' : theme.accent}; color:#fff; border:none; padding:7px 11px; border-radius:8px; font-size:0.76rem; font-weight:900; cursor:pointer; white-space:nowrap;">
              ${state.addOpen ? '✕ बंद' : '➕ जोड़ें'}
            </button>
          </div>

          ${addBoxHtml}

          <div style="font-size:0.80rem; font-weight:900; color:#0f172a; margin-bottom:6px;">
            ${theme.listTitle} (${totalItems}):
          </div>
          <div>${cardsHtml}</div>
          ${pagerHtml}
        </div>
      </div>
    `;

    modal.style.removeProperty('display');
    modal.style.setProperty('display', 'flex', 'important');

    if (activeId && document.getElementById(activeId)) {
      const inp = document.getElementById(activeId);
      inp.focus();
      if (activePos !== null && typeof inp.setSelectionRange === 'function') {
        try { inp.setSelectionRange(activePos, activePos); } catch (_) { }
      }
    }
  }

  function renderWatchModalAddSearchHits(mode) {
    const state = watchModalState[mode === 'target' ? 'target' : 'achieved'];
    const hits = Array.isArray(state.searchHits) ? state.searchHits : [];
    const q = String(state.addQuery || '').trim();
    if (q.length < 2) return '';
    if (hits.length === 0) {
      return `<div style="font-size:0.74rem;color:#92400e;font-weight:700;padding:4px 2px;">⏳ खोजा जा रहा है या कोई साथी नहीं मिला...</div>`;
    }
    const escM = (v) => String(v || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    return `<div style="max-height:140px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;">${hits.slice(0, 8).map((h, i) => `
      <button type="button" onclick="window.AarogyamETailer.selectWatchModalAddMember('${mode === 'target' ? 'target' : 'achieved'}', ${i})"
        style="text-align:left;background:#fff;border:1px solid #cbd5e1;border-radius:7px;padding:5px 8px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:6px;">
        <span style="font-size:0.76rem;font-weight:900;color:#0f172a;">${escM(h.name)} ${h.cid ? `(${escM(h.cid)})` : ''} • 📱 ${escM(h.mobile)}</span>
        <span style="font-size:0.68rem;font-weight:800;color:#0284c7;">चुनें ➔</span>
      </button>
    `).join('')}</div>`;
  }

  function openWatchCrossCheckModal(mode) {
    const mKey = mode === 'target' ? 'target' : 'achieved';
    watchModalState[mKey].page = 1;
    renderWatchCrossCheckModal(mKey);
  }

  function setWatchModalPage(mode, page) {
    const mKey = mode === 'target' ? 'target' : 'achieved';
    watchModalState[mKey].page = Math.max(1, Number(page) || 1);
    renderWatchCrossCheckModal(mKey);
    const sc = document.getElementById('wmScroll_' + mKey);
    if (sc) sc.scrollTop = 0;
  }

  function setWatchModalSearch(mode, query) {
    const mKey = mode === 'target' ? 'target' : 'achieved';
    watchModalState[mKey].search = query || '';
    watchModalState[mKey].page = 1;
    renderWatchCrossCheckModal(mKey);
  }

  function toggleWatchModalAdd(mode) {
    const mKey = mode === 'target' ? 'target' : 'achieved';
    const st = watchModalState[mKey];
    st.addOpen = !st.addOpen;
    st.selected = null;
    st.addQuery = '';
    st.searchHits = [];
    renderWatchCrossCheckModal(mKey);
  }

  let wmAddTimer = null;
  function handleWatchModalAddSearch(mode, query) {
    const mKey = mode === 'target' ? 'target' : 'achieved';
    const st = watchModalState[mKey];
    st.addQuery = query || '';
    const q = String(query || '').trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    if (q.length < 2) {
      st.searchHits = [];
      const el = document.getElementById('wmAddResults_' + mKey);
      if (el) el.innerHTML = '';
      return;
    }
    const netApi = window.AarogyamTeamNetwork;
    const pool = (netApi && typeof netApi.getAllLoadedNetworkNodes === 'function')
      ? netApi.getAllLoadedNetworkNodes()
      : [];
    const byM = new Map();
    pool.forEach(n => {
      const m = sanitize10DigitMobile(n.member_mobile);
      if (!m) return;
      const hit = (n.member_name || '').toLowerCase().includes(q)
        || (n.company_distributor_id || '').toLowerCase().includes(q)
        || m.includes(q)
        || (qDigits.length >= 3 && m.includes(qDigits));
      if (hit) {
        const tgt = netApi && typeof netApi.getWorkingTargetAmount === 'function' ? netApi.getWorkingTargetAmount(n) : (Number(n.self_target) || 0);
        const ach = (Number(n.self_achieved) || 0) + (Number(n.consumer_achieved) || 0);
        byM.set(m, { is_network: true, mobile: m, name: n.member_name || m, cid: n.company_distributor_id || '', targetAmt: tgt, achievedAmt: ach });
      }
    });
    getLocalDiaryEntries().forEach(e => {
      if (!e || e.is_side_diary || e.is_network_member || e.type === 'team') return;
      const m = sanitize10DigitMobile(e.mobile);
      if (!m || byM.has(m)) return;
      if ((e.name || '').toLowerCase().includes(q) || m.includes(q) || (qDigits.length >= 3 && m.includes(qDigits))) {
        byM.set(m, { is_network: false, id: String(e.id || m), mobile: m, name: e.name || m, cid: '', targetAmt: Number(e.target_amount) || 0, achievedAmt: Number(e.achieved_amount) || 0 });
      }
    });
    st.searchHits = Array.from(byM.values());
    const box = document.getElementById('wmAddResults_' + mKey);
    if (box) box.innerHTML = renderWatchModalAddSearchHits(mKey);

    clearTimeout(wmAddTimer);
    wmAddTimer = setTimeout(async () => {
      if (!netApi) return;
      let extraRows = [];
      try {
        if (typeof netApi.searchDownlineMembersServer === 'function') {
          const r = await netApi.searchDownlineMembersServer({ query: q, limit: 15 }).catch(() => null);
          if (r && Array.isArray(r.rows)) extraRows = extraRows.concat(r.rows);
        }
        if (extraRows.length === 0 && typeof netApi.searchDownlineDeepFallback === 'function') {
          const dRows = await netApi.searchDownlineDeepFallback(q).catch(() => []);
          if (Array.isArray(dRows)) extraRows = extraRows.concat(dRows);
        }
      } catch (_) { }
      if (extraRows.length > 0 && String(watchModalState[mKey].addQuery || '').trim().toLowerCase() === q) {
        extraRows.forEach(n => {
          const m = sanitize10DigitMobile(n.member_mobile);
          if (m && !byM.has(m)) {
            const tgt = (Number(n.self_target) || 0) + (Number(n.consumer_target) || 0) + (Number(n.team2_target) || 0);
            const ach = (Number(n.self_achieved) || 0) + (Number(n.consumer_achieved) || 0);
            byM.set(m, { is_network: true, mobile: m, name: n.member_name || m, cid: n.company_distributor_id || '', targetAmt: tgt, achievedAmt: ach });
          }
        });
        st.searchHits = Array.from(byM.values());
        const b2 = document.getElementById('wmAddResults_' + mKey);
        if (b2) b2.innerHTML = renderWatchModalAddSearchHits(mKey);
      }
    }, 220);
  }

  function selectWatchModalAddMember(mode, idx) {
    const mKey = mode === 'target' ? 'target' : 'achieved';
    const st = watchModalState[mKey];
    const hit = st.searchHits[Number(idx)];
    if (!hit) return;
    st.selected = hit;
    st.searchHits = [];
    renderWatchCrossCheckModal(mKey);
  }

  async function saveWatchModalQuickAdd(mode) {
    const mKey = mode === 'target' ? 'target' : 'achieved';
    const st = watchModalState[mKey];
    const sel = st.selected;
    if (!sel) return;
    const tgtVal = Math.max(0, Number(document.getElementById('wmAddTgt_' + mKey)?.value || 0) || 0);
    const achVal = Math.max(0, Number(document.getElementById('wmAddAch_' + mKey)?.value || 0) || 0);
    const netApi = window.AarogyamTeamNetwork;

    if (sel.is_network && netApi && typeof netApi.syncMemberRemarkToCloud === 'function') {
      await netApi.syncMemberRemarkToCloud(sel.mobile, tgtVal, achVal, null, null, true);
    } else {
      const entries = getLocalDiaryEntries();
      const idx = entries.findIndex(e => String(e.id) === String(sel.id) || sanitize10DigitMobile(e.mobile) === sel.mobile);
      if (idx >= 0) {
        entries[idx].target_amount = tgtVal;
        entries[idx].achieved_amount = achVal;
        saveLocalDiaryEntries(entries);
        syncDiaryToVaultAsync(entries);
        if (netApi && typeof netApi.syncOwnTargetToCloud === 'function') {
          await netApi.syncOwnTargetToCloud(getRadarTargets(), false, { fromSurveyRemark: true }).catch(() => null);
        }
      }
    }

    st.selected = null;
    st.addOpen = false;
    st.addQuery = '';
    st.searchHits = [];
    renderGrowthProjection();
    renderWatchCrossCheckModal(mKey);
    if (typeof showToast === 'function') {
      showToast(achVal > 0 ? '✅ टारगेट व अचीव दोनों सुरक्षित हो गए!' : '🎯 टारगेट सुरक्षित हो गया (Watch 2 में जुड़ेगा)!', 'success');
    }
  }

  function openAchievedBreakdownModal() {
    openWatchCrossCheckModal('achieved');
  }

  function closeAchievedBreakdownModal() {
    const modal = document.getElementById('achievedBreakdownModal');
    if (modal) {
      modal.style.removeProperty('display');
      modal.style.setProperty('display', 'none', 'important');
    }
  }

  window.AarogyamETailer = {
    handleKbMobileAutoLookup: handleKbMobileAutoLookup,
    openEditPartyModal: openEditPartyModal,
    closeEditPartyModal: closeEditPartyModal,
    handleKbEditPartySubmit: handleKbEditPartySubmit,
    deleteCurrentKbCustomer: deleteCurrentKbCustomer,
    deleteKbTransaction: deleteKbTransaction,

    // Khatabook Pro Exports
    setKhatabookPartyType: setKhatabookPartyType,
    setKhatabookQuickFilter: setKhatabookQuickFilter,
    filterKhatabookList: filterKhatabookList,
    toggleKhatabookFilter: toggleKhatabookFilter,
    renderKhatabookPro: renderKhatabookPro,
    loadKbEntriesFromSupabase: loadKbEntriesFromSupabase,
    openAddPartyModal: openAddPartyModal,
    closeAddPartyModal: closeAddPartyModal,
    handleKbAddPartySubmit: handleKbAddPartySubmit,
    openCustomerLedger: openCustomerLedger,
    closeCustomerLedgerModal: closeCustomerLedgerModal,
    callCurrentKbCustomer: callCurrentKbCustomer,
    openAddTxModal: openAddTxModal,
    closeAddTxModal: closeAddTxModal,
    kbCalcPress: kbCalcPress,
    handleKbLocalAttachment: handleKbLocalAttachment,
    saveKbTransaction: saveKbTransaction,
    sendKbWhatsAppReminder: sendKbWhatsAppReminder,
    sendKbWhatsAppReminderForCustomer: sendKbWhatsAppReminderForCustomer,
    shareKbTransaction: shareKbTransaction,
    sendKbSmsReminder: sendKbSmsReminder,
    openCustomerPassbookDirect: openCustomerPassbookDirect,
    openPublicPassbookByCode: openPublicPassbookByCode,
    closePublicPassbookModal: closePublicPassbookModal,
    callPassbookSupport: callPassbookSupport,
    whatsappPassbookSupport: whatsappPassbookSupport,
    downloadPassbookPdf: downloadPassbookPdf,
    openCashbookModal: openCashbookModal,
    _kbGetEntries: getKbEntries,
    _kbSaveEntries: saveKbEntries,
    _kbGetActiveCustomer: () => activeKbCustomer,
    _kbSetActiveCustomer: (c) => { activeKbCustomer = c; },
    _kbGetActiveTxMode: () => activeKbTxMode,
    _kbSetActiveTxMode: (m) => { activeKbTxMode = m; },
    _kbGetUserMobile: getUserMobile,
    _kbGetUserName: getUserDisplayName,
    _kbGetShareId: getAppUserShareId,
    _kbGenCode: generateShortCode,
    _kbGenUUID: generateKbUUID,
    _kbShowToast: showToast,
    showToast: showToast,
    resetIncomeCalcAutoSync: resetIncomeCalcAutoSync,
    recalcRadarMasterTargetPreview: recalcRadarMasterTargetPreview,
    syncDiaryToVaultAsync: syncDiaryToVaultAsync,
    renderDiaryFollowups: renderDiaryFollowups,
    renderTodoPlanner: renderTodoPlanner,
    switchMissionScorePeriod: switchMissionScorePeriod,
    toggleMissionGoalSettings: toggleMissionGoalSettings,
    saveLocalMissionGoals: saveLocalMissionGoals,
    logQuickTodayBusiness: logQuickTodayBusiness,
    checkIncomingKhataShortCode: checkIncomingKhataShortCode,
    setFollowupSourceMode: setFollowupSourceMode,
    setNetworkMessageMode: setNetworkMessageMode,
    resumeHubQueue: resumeHubQueue,
    handleNetworkScopeChange: handleNetworkScopeChange,
    handleUniversalFollowupSearch: handleUniversalFollowupSearch,
    clearUniversalFollowupSearch: clearUniversalFollowupSearch,
    handleNetworkSearchInput: handleNetworkSearchInput,
    pinNetworkLeader: pinNetworkLeader,
    clearNetworkSearchAndLeader: clearNetworkSearchAndLeader,
    openNetworkCardWhatsApp: openNetworkCardWhatsApp,
    switchTodoMasterTab: switchTodoMasterTab,
    renderTeamNetworkTodoSection: renderTeamNetworkTodoSection,
    handleTodoNetworkSearch: handleTodoNetworkSearch,
    setTodoNetworkFilter: setTodoNetworkFilter,
    changeTodoNetworkPage: changeTodoNetworkPage,
    updateHubPreviewText: updateHubPreviewText,
    attachSuggestedItemImage: attachSuggestedItemImage,
    prevTarget: prevTarget,
    switchTutorialVideo: function (btnOrUrl) {
      const url = typeof btnOrUrl === 'string' ? btnOrUrl : (btnOrUrl?.dataset?.embedUrl || '');
      const iframe = document.getElementById('tutorialVideoIframe');
      if (iframe && url) iframe.src = url;
    },

    handleVcfFileImport: handleVcfFileImport,
    render8LevelLockGrid: render8LevelLockGrid,
    openLevelInfoModal: openLevelInfoModal,
    openUniversalShareModalFromHub: openUniversalShareModalFromHub,
    toggleFaq: toggleFaq,
    filterFaqs: filterFaqs,
    updateLiveAnnouncementTicker: updateLiveAnnouncementTicker,
    renderDiaryLedger: renderDiaryLedger,
    handleTab2KhataSubmit: handleTab2KhataSubmit,
    sendKhataStatementWhatsApp: sendKhataStatementWhatsApp,
    openDiaryContactPicker: openDiaryContactPicker,
    closeDiaryContactPicker: closeDiaryContactPicker,
    pickDeviceContacts: pickDeviceContacts,
    triggerVcfImport: triggerVcfImport,
    directFillToEntryForm: directFillToEntryForm,
    directFillToKhataForm: directFillToKhataForm,
    switchPickerCategory: switchPickerCategory,
    filterDiaryPickerContacts: filterDiaryPickerContacts,
    selectContactFromDiary: selectContactFromDiary,
    handleMobileInputSanitize: handleMobileInputSanitize,
    sanitize10DigitMobile: sanitize10DigitMobile,
    pickFromPhonebook: pickFromPhonebook,
    setAutomationMode: setAutomationMode,
    loadFollowupHubCatalogData: loadFollowupHubCatalogData,
    handleMainSubjectChange: handleMainSubjectChange,
    handleSubItemChange: handleSubItemChange,
    handleImageAttach: handleImageAttach,
    removeAttachedImage: removeAttachedImage,
    sendAndNext: sendAndNext,
    sendBroadcastToWhatsApp: sendBroadcastToWhatsApp,
    callAndRemarkActiveTarget: callAndRemarkActiveTarget,
    skipToNextTarget: skipToNextTarget,
    copyMessageText: copyMessageText,
    updateHubQueueProgressUI: updateHubQueueProgressUI,
    resetHubQueue: resetHubQueue,
    // Master Smart Diary Upgrades
    toggleAccordion: toggleAccordion,
    playStepAudio: playStepAudio,
    toggleSelectAll: toggleSelectAll,
    toggleContactSelect: toggleContactSelect,
    handleDateFilter: handleDateFilter,
    startQueue: startQueue,
    stepQueueNext: stepQueueNext,
    openCallQueue: openCallQueue,
    closeCallRemarkModal: closeCallRemarkModal,
    openWriteCustomMessageMode: openWriteCustomMessageMode,
    insertCustomMsgPlaceholder: insertCustomMsgPlaceholder,
    getSavedCustomMessages: getSavedCustomMessages,
    saveCurrentCustomMessage: saveCurrentCustomMessage,
    loadSavedCustomMessage: loadSavedCustomMessage,
    renderSavedMessagesDropdown: renderSavedMessagesDropdown,
    openContactHistoryModal: openContactHistoryModal,
    openRemarkAndPlanModal: openRemarkAndPlanModal,
    saveRemarkAndPlanSubmit: saveRemarkAndPlanSubmit,
    downloadMasterUniversalBackup: downloadMasterUniversalBackup,
    handleBackupFileRestore: handleBackupFileRestore,
    addContactDirectToDiary: addContactDirectToDiary,
    recordQuickCallOutcome: recordQuickCallOutcome,
    addCustomFilter: addCustomFilter,
    openAddCustomFilterModal: openAddCustomFilterModal,
    getCustomFiltersList: getCustomFiltersList,
    populateCustomFilterDropdowns: populateCustomFilterDropdowns,
    setFollowupQuickFilter: setFollowupQuickFilter,
    toggleFollowupMultiFilter: toggleFollowupMultiFilter,
    openCallRemarkModalForContact: openCallRemarkModalForContact,
    changeFollowupPage: changeFollowupPage,
    changeTodoHistoryPage: changeTodoHistoryPage,
    changeTodoKhataPage: changeTodoKhataPage,
    setTodoKhataFilter: setTodoKhataFilter,
    handleTodoKhataSearch: handleTodoKhataSearch,
    setTodoGeneralFilter: setTodoGeneralFilter,
    handleTodoGeneralSearch: handleTodoGeneralSearch,
    setTodoHistoryFilter: setTodoHistoryFilter,
    handleTodoHistorySearch: handleTodoHistorySearch,
    changeTodoGeneralPage: changeTodoGeneralPage,
    openKhataForContact: openKhataForContact,
    ensureAarogyamTeamId: ensureAarogyamTeamId,
    incrementTodayActionCount: incrementTodayActionCount,
    openRadarTargetModal: openRadarTargetModal,
    openAchievedBreakdownModal: openAchievedBreakdownModal,
    closeAchievedBreakdownModal: closeAchievedBreakdownModal,
    closeAllocatedTargetsModal: closeAllocatedTargetsModal,
    openWatchCrossCheckModal: openWatchCrossCheckModal,
    renderWatchCrossCheckModal: renderWatchCrossCheckModal,
    setWatchModalPage: setWatchModalPage,
    setWatchModalSearch: setWatchModalSearch,
    toggleWatchModalAdd: toggleWatchModalAdd,
    handleWatchModalAddSearch: handleWatchModalAddSearch,
    selectWatchModalAddMember: selectWatchModalAddMember,
    saveWatchModalQuickAdd: saveWatchModalQuickAdd,
    closeRadarTargetModal: closeRadarTargetModal,
    saveRadarTargetModal: saveRadarTargetModal,
    getRadarTargets: getRadarTargets,
    saveRadarTargets: saveRadarTargets,
    shareTargetRemarkOnWhatsApp: shareTargetRemarkOnWhatsApp,
    shareTargetForContactOnWhatsApp: shareTargetForContactOnWhatsApp,
    toggleAllocatedTargetsList: toggleAllocatedTargetsList,
    renderAllocatedTargetsList: renderAllocatedTargetsList,
    updateRetailWeekValue: updateRetailWeekValue,
    addRetailCalcWeek: addRetailCalcWeek,
    removeRetailCalcWeek: removeRetailCalcWeek,
    fillConsumerTargetIntoWeek1: fillConsumerTargetIntoWeek1,
    updateGenBizValue: updateGenBizValue,
    updatePowerTeamValue: updatePowerTeamValue,
    updateTeamCalcPct: updateTeamCalcPct,
    updateClosingTimers: updateClosingTimers,
    getTargetDaysRemainingInfo: getTargetDaysRemainingInfo,
    syncAllDirectReferralsToDiaryAsync: syncAllDirectReferralsToDiaryAsync,
    manualCloudBackupNow: manualCloudBackupNow,
    closeCurrentCycleFinal: closeCurrentCycleFinal,
    renderCycleAndQuarterSection: renderCycleAndQuarterSection,
    hydrateMyTeamFromCloudOnce: loadDiaryFromVaultAsync,
    saveCallRemark: saveCallRemark,
    openEditCategoryModal: openEditCategoryModal,
    closeEditCategoryModal: closeEditCategoryModal,
    handleEditTypeChange: handleEditTypeChange,
    saveEditedContact: saveEditedContact,
    hideDiaryEntry: hideDiaryEntry,
    unhideAllContacts: unhideAllContacts,
    saveCallRemark: saveCallRemark,
    closeCallRemarkModal: closeCallRemarkModal,
    renderTodoPlanner: renderTodoPlanner,
    switchMissionScorePeriod: switchMissionScorePeriod,
    toggleMissionGoalSettings: toggleMissionGoalSettings,
    saveLocalMissionGoals: saveLocalMissionGoals,
    logQuickTodayBusiness: logQuickTodayBusiness,
    toggleStarContact: toggleStarContact,
    isContactStarred: isContactStarred,
    handleTodoSubmit: handleTodoSubmit,
    toggleTodoItemStatus: toggleTodoItemStatus,
    deleteTodoItem: deleteTodoItem,
    isUserAccountActive: isUserAccountActive,
    renderAutoshipTracker: renderAutoshipTracker,
    renderDirectTeamCards: renderDirectTeamCards,
    renderTeamCardsHtml: renderTeamCardsHtml,
    openLevelRoadmapModal: openLevelRoadmapModal,
    sendAutoshipFreeAlert: sendAutoshipFreeAlert,
    getAppUserShareId: getAppUserShareId,
    buildUnifiedCardActionBar: buildUnifiedCardActionBar,
    openUnifiedCardWhatsApp: openUnifiedCardWhatsApp,
    openSmartFollowupPicker: openSmartFollowupPicker,
    closeSmartFollowupPicker: closeSmartFollowupPicker,
    sendSmartFollowupOption: sendSmartFollowupOption,
    acceptIncomingKhata: acceptIncomingKhata,
    checkIncomingKhataShare: checkIncomingKhataShare,
    setFollowupFilter: setFollowupFilter,
    renderDiaryFollowups: renderDiaryFollowups,
    renderGrowthProjection: renderGrowthProjection,
    // Smart Business Diary API
    setEntityType: setEntityType,
    setTeamStatus: setTeamStatus,
    setNeedCategory: setNeedCategory,
    handleDiaryMainSubjectChange: handleDiaryMainSubjectChange,
    handleDiarySubItemChange: handleDiarySubItemChange,
    populateDiarySubItemDropdown: populateDiarySubItemDropdown,
    applyFollowupMultiFilters: applyFollowupMultiFilters,
    resetFollowupMultiFilters: resetFollowupMultiFilters,
    changeFollowupPage: changeFollowupPage,
    handleEditMainSubjectChange: handleEditMainSubjectChange,
    populateEditSubItemDropdown: populateEditSubItemDropdown,
    handleDiaryFormSubmit: handleDiaryFormSubmit,
    setLedgerFilter: setLedgerFilter,
    filterLedgerEntries: filterLedgerEntries,
    deleteDiaryEntry: deleteDiaryEntry,
    renderEntryPageContactList: renderEntryPageContactList,
    getAppUserProfileId: getAppUserProfileId,
    downloadDiaryReport: downloadDiaryReport,
    setIncomeTarget: setIncomeTarget,
    handleCashflowSubmit: handleCashflowSubmit,
    deleteCashflowItem: deleteCashflowItem,
    renderCashflowSummary: renderCashflowSummary,
    toggleExpenseCategories: toggleExpenseCategories,
    toggleLegacyTools: toggleLegacyTools,
    markFollowupDone: markFollowupDone,

    switchTab: switchTab,

    toggleTheme: function () {
      const isLight = document.body.classList.contains('light-theme');
      const nextTheme = isLight ? 'dark' : 'light';
      localStorage.setItem('AI_THEME', nextTheme);
      applyTheme(nextTheme);
      showToast(nextTheme === 'light' ? '🌞 लाइट मोड सक्रिय!' : '🌙 डार्क मोड सक्रिय!', 'success');
    },

    selectCategory: function (catId) {
      activeCategory = catId;
      selectedProblem = null;
      renderSurveyCategories();
    },

    selectProblem: function (probId) {
      const currentCat = (catalogData && catalogData.categories || []).find(c => c.id === activeCategory);
      if (currentCat && currentCat.problems) {
        selectedProblem = currentCat.problems.find(p => p.id === probId);
      }
      renderCategoryProblems();
    },

    sendSolutionWhatsApp: function (probId) {
      if (!selectedProblem) return;
      let msg = selectedProblem.whatsapp_msg || '';
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
    },

    openAddToKhataModal: function (probId) {
      const modal = document.getElementById('addKhataModal');
      if (modal) modal.classList.add('show');
    },

    openManualKhataModal: function () {
      const modal = document.getElementById('addKhataModal');
      if (modal) modal.classList.add('show');
    },

    closeKhataModal: function () {
      const modal = document.getElementById('addKhataModal');
      if (modal) modal.classList.remove('show');
    },

    saveKhataEntry: function (e) {
      e.preventDefault();
      const name = document.getElementById('khataModalName').value.trim();
      const phone = document.getElementById('khataModalPhone').value.trim();
      const prods = document.getElementById('khataModalProducts').value.trim();
      const bill = Number(document.getElementById('khataModalBill').value) || 0;
      const cash = Number(document.getElementById('khataModalCash').value) || 0;
      const udhar = Math.max(0, bill - cash);

      if (!name || bill <= 0) {
        alert("कृपया ग्राहक का नाम और बिल राशि दर्ज करें।");
        return;
      }

      if (!vault.khata_records) vault.khata_records = [];
      vault.khata_records.unshift({
        id: 'kh_' + Date.now(),
        customer_name: name,
        mobile: phone,
        products_detail: prods,
        bill_amount: bill,
        cash_paid: cash,
        udhar_balance: udhar,
        date: new Date().toISOString().split('T')[0]
      });

      vault.friday_retail_total = (vault.friday_retail_total || 0) + bill;
      vault.fortnight_turnover = (vault.fortnight_turnover || 0) + bill;
      saveLocalVault();

      window.AarogyamETailer.closeKhataModal();
      renderAllViews();
      showToast("🎉 खाता एंट्री दर्ज हो गई!", "success");
      document.getElementById('khataEntryForm').reset();

      if (window.AarogyamTeamSecurity && typeof window.AarogyamTeamSecurity.checkFirstTimeOptInPrompt === 'function') {
        setTimeout(() => {
          window.AarogyamTeamSecurity.checkFirstTimeOptInPrompt();
        }, 600);
      }
    },

    deleteKhataEntry: function (idx) {
      if (confirm("क्या आप वाकई इस प्रविष्टि को हटाना चाहते हैं?")) {
        vault.khata_records.splice(idx, 1);
        saveLocalVault();
        renderKhataLedger();
        renderClosingStats();
      }
    },

    openIncomeLogModal: function () {
      const modal = document.getElementById('addIncomeLogModal');
      if (modal) modal.classList.add('show');
    },

    closeIncomeLogModal: function () {
      const modal = document.getElementById('addIncomeLogModal');
      if (modal) modal.classList.remove('show');
    },

    saveIncomeLogEntry: function (e) {
      e.preventDefault();
      const cycleName = document.getElementById('incomeLogCycleName').value.trim();
      const total = Number(document.getElementById('incomeLogTotal').value) || 0;

      if (!cycleName || total <= 0) {
        alert("कृपया विवरण और राशि दर्ज करें।");
        return;
      }

      vault.xp = (vault.xp || 0) + 50;
      vault.fortnight_turnover = (vault.fortnight_turnover || 0) + total;
      saveLocalVault();

      window.AarogyamETailer.closeIncomeLogModal();
      renderAllViews();
      showToast("🎉 कमाई दर्ज हुई!", "success");
      document.getElementById('incomeLogForm').reset();
    },

    openTutorialModal: function () {
      const modal = document.getElementById('smartETailerTutorialModal');
      if (modal) {
        try {
          const tut = JSON.parse(localStorage.getItem('AI_ADMIN_TUTORIAL_CONFIG') || '{}');
          const iframe = document.getElementById('tutorialVideoIframe');
          const hasValidCustomUrl = Boolean(tut.video_url && !/dQw4w9WgXcQ/i.test(tut.video_url));
          if (hasValidCustomUrl && iframe) {
            iframe.src = tut.video_url;
          } else {
            fetch(`/data/webinar-recordings.json?v=${Math.floor(Date.now() / 300000)}`)
              .then(r => r.ok ? r.json() : null)
              .then(d => {
                const list = (d && (Array.isArray(d) ? d : d.recordings)) || [];
                const valid = list.filter(v => v && v.status !== 'archived' && !/dQw4w9WgXcQ/i.test(`${v.youtube_url || ''} ${v.video_url || ''} ${v.youtube_id || ''}`));
                valid.sort((a, b) => {
                  const aNs = /netsurf|e book|business/i.test(`${a.category || ''} ${a.subject || ''}`) ? 1 : 0;
                  const bNs = /netsurf|e book|business/i.test(`${b.category || ''} ${b.subject || ''}`) ? 1 : 0;
                  if (aNs !== bNs) return bNs - aNs;
                  return ((b.pinned || b.order_type === 'pinned') ? 1 : 0) - ((a.pinned || a.order_type === 'pinned') ? 1 : 0);
                });
                const picked = valid.slice(0, 3);
                const tabs = modal.querySelectorAll('.btn-tutorial-video-tab');
                picked.forEach((vid, idx) => {
                  const rawUrl = vid.youtube_url || vid.video_url || '';
                  const m = rawUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/|live\/))([\w-]{10,12})/);
                  const ytId = vid.youtube_id || (m ? m[1] : '');
                  if (!ytId) return;
                  const embedUrl = `https://www.youtube-nocookie.com/embed/${ytId}?enablejsapi=1`;
                  if (tabs[idx]) {
                    tabs[idx].dataset.embedUrl = embedUrl;
                    tabs[idx].textContent = `📹 ${idx + 1}. ${(vid.title || 'AarogyamTube वीडियो').slice(0, 28)}`;
                  }
                  if (idx === 0 && iframe) iframe.src = embedUrl;
                });
              })
              .catch(() => {});
          }
          if (tut.steps && Array.isArray(tut.steps) && tut.steps.length) {
            const guideBox = modal.querySelector('#tutorialModalContent ol');
            if (guideBox) {
              guideBox.innerHTML = tut.steps.map(s => `<li style="margin-bottom:6px;">${s}</li>`).join('');
            }
          }
        } catch (e) { }
        modal.classList.add('show');
      }
    },

    closeTutorialModal: function () {
      const modal = document.getElementById('smartETailerTutorialModal');
      if (modal) {
        modal.classList.remove('show');
        modal.style.display = 'none';
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      const audioEl = document.getElementById('globalVoiceNarrationAudio');
      if (audioEl) {
        audioEl.pause();
      }
      const iframe = document.getElementById('tutorialVideoIframe');
      if (iframe) {
        iframe.src = iframe.src;
      }
    },

    completeCareerRank: function (rankId, rewardXp) {
      if (!vault.completed_ranks) vault.completed_ranks = [];
      if (!vault.completed_ranks.includes(rankId)) {
        vault.completed_ranks.push(rankId);
        vault.xp = (vault.xp || 0) + (rewardXp || 200);
        saveLocalVault();
        renderCareerLadderAndSuccessPath();
        showToast(`🏆 मुकाम पूरा हुआ! +${rewardXp} XP मिला!`, "success");
      }
    },

    // ---------------------------------------------------------
    // REAL-TIME AUDIO CONTROLLER WITH LIVE PROGRESS BAR & SEEK
    // ---------------------------------------------------------
    playAudioWithProgressBar: function (id, title, speaker, text, audioUrl) {
      window.AarogyamETailer.stopAllAudio();
      currentPlayingLessonId = id;
      audioState.currentTitle = title || 'ऑडियो लेसन';
      audioState.currentSpeaker = speaker || 'आरोग्यम ट्रेनर';
      audioState.currentTime = 0;

      const cleanedText = cleanTextForSpeech(text || title || '');
      // Estimate duration based on Hindi word count (approx 2.2 words per sec for steady confidence)
      const wordCount = cleanedText.split(/\s+/).length;
      audioState.totalDuration = Math.max(25, Math.round(wordCount / 2.2));
      audioState.isPlaying = true;
      audioState.isPaused = false;

      // Update UI elements
      const titleEl = document.getElementById('activePlayerTitle');
      const spkEl = document.getElementById('activePlayerSpeaker');
      const eqEl = document.getElementById('activePlayerEqualizer');
      const iconEl = document.getElementById('universalPlayPauseIcon');
      const totalDurEl = document.getElementById('audioTotalDurationDisplay');

      if (titleEl) titleEl.textContent = `🎙️ ${audioState.currentTitle}`;
      if (spkEl) spkEl.textContent = `🎙️ ${audioState.currentSpeaker}`;
      if (eqEl) eqEl.classList.add('playing');
      if (iconEl) iconEl.textContent = '⏸️ पॉज़ करें';
      if (totalDurEl) {
        const mins = Math.floor(audioState.totalDuration / 60);
        const secs = audioState.totalDuration % 60;
        totalDurEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      }

      // Background MediaSession API Integration (Lock screen & Notification bar playback widget)
      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: audioState.currentTitle,
            artist: audioState.currentSpeaker,
            album: 'आरोग्यम स्मार्ट ई-टेलर 2026',
            artwork: [
              { src: '/images/aarogyam-logo.png', sizes: '96x96', type: 'image/png' },
              { src: '/images/aarogyam-logo.png', sizes: '192x192', type: 'image/png' },
              { src: '/images/aarogyam-logo.png', sizes: '512x512', type: 'image/png' }
            ]
          });
          navigator.mediaSession.playbackState = 'playing';

          navigator.mediaSession.setActionHandler('play', () => {
            window.AarogyamETailer.togglePlayPauseAudio();
          });
          navigator.mediaSession.setActionHandler('pause', () => {
            window.AarogyamETailer.togglePlayPauseAudio();
          });
          navigator.mediaSession.setActionHandler('stop', () => {
            window.AarogyamETailer.stopAllAudio();
          });
          navigator.mediaSession.setActionHandler('nexttrack', () => {
            window.AarogyamETailer.playNextAudio();
          });
          navigator.mediaSession.setActionHandler('previoustrack', () => {
            window.AarogyamETailer.playPrevAudio();
          });
          navigator.mediaSession.setActionHandler('seekbackward', () => {
            audioState.currentTime = Math.max(0, audioState.currentTime - 10);
            window.AarogyamETailer.updateAudioProgressUI();
          });
          navigator.mediaSession.setActionHandler('seekforward', () => {
            audioState.currentTime = Math.min(audioState.totalDuration, audioState.currentTime + 10);
            window.AarogyamETailer.updateAudioProgressUI();
          });
        } catch (e) { }
      }

      // If audio file URL is available, play via Audio element
      if (audioUrl && audioUrl.startsWith('http')) {
        audioPlayer.src = audioUrl;
        audioPlayer.loop = false;
        audioPlayer.play().catch(() => { });
        audioPlayer.ontimeupdate = () => {
          if (audioPlayer.duration) {
            audioState.currentTime = Math.round(audioPlayer.currentTime);
            audioState.totalDuration = Math.round(audioPlayer.duration);
            window.AarogyamETailer.updateAudioProgressUI();
          }
        };
        audioPlayer.onended = () => {
          autoPlayNextAudio();
        };
      } else if ('speechSynthesis' in window && cleanedText) {
        // Continuous Background Audio Keep-Alive Channel (Locks audio session so OS does not sleep when screen locked)
        try {
          audioPlayer.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
          audioPlayer.loop = true;
          audioPlayer.volume = 0.01;
          audioPlayer.play().catch(() => { });
        } catch (e) { }

        // High-Confidence Natural Hindi Speech Synthesis
        const u = new SpeechSynthesisUtterance(cleanedText);
        u.lang = 'hi-IN';
        u.rate = 0.95; // Steady and assertive leadership tempo
        u.pitch = 1.0; // Firm pitch to eliminate voice tremor/jitter

        const hiVoice = getHighConfidenceHindiVoice();
        if (hiVoice) u.voice = hiVoice;

        u.onend = () => {
          autoPlayNextAudio();
        };

        u.onerror = (err) => {
          console.warn("Audio speech playback notice:", err);
          window.AarogyamETailer.stopAllAudio();
        };

        audioState.speechUtterance = u;
        window.speechSynthesis.speak(u);

        // Progress bar tick interval (every 250ms)
        if (audioState.timerInterval) clearInterval(audioState.timerInterval);
        audioState.timerInterval = setInterval(() => {
          if (audioState.isPlaying && !audioState.isPaused) {
            audioState.currentTime += 0.25;
            if (audioState.currentTime >= audioState.totalDuration) {
              audioState.currentTime = audioState.totalDuration;
            }
            window.AarogyamETailer.updateAudioProgressUI();
          }
        }, 250);
      }

      showToast(`🔊 '${audioState.currentTitle}' शुरू हुआ!`, "info");
    },

    updateAudioProgressUI: function () {
      const fillEl = document.getElementById('universalAudioProgressFill');
      const curTimeEl = document.getElementById('audioCurrentTimeDisplay');

      const pct = Math.min(100, (audioState.currentTime / Math.max(1, audioState.totalDuration)) * 100);
      if (fillEl) fillEl.style.width = `${pct}%`;

      if (curTimeEl) {
        const curSec = Math.floor(audioState.currentTime);
        const mins = Math.floor(curSec / 60);
        const secs = curSec % 60;
        curTimeEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      }
    },

    togglePlayPauseAudio: function () {
      if (!audioState.isPlaying) {
        // Start Master audio if none is playing
        window.AarogyamETailer.playTutorialMasterAudio();
        return;
      }

      const iconEl = document.getElementById('universalPlayPauseIcon');
      const eqEl = document.getElementById('activePlayerEqualizer');

      if (audioState.isPaused) {
        // Resume
        if ('speechSynthesis' in window && window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        } else if (audioPlayer.src) {
          audioPlayer.play();
        }
        audioState.isPaused = false;
        if ('mediaSession' in navigator) {
          navigator.mediaSession.playbackState = 'playing';
        }
        if (iconEl) iconEl.textContent = '⏸️ पॉज़ करें';
        if (eqEl) eqEl.classList.add('playing');
        showToast("▶️ ऑडियो पुनः शुरू", "info");
      } else {
        // Pause
        if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
          window.speechSynthesis.pause();
        } else if (audioPlayer.src) {
          audioPlayer.pause();
        }
        audioState.isPaused = true;
        if ('mediaSession' in navigator) {
          navigator.mediaSession.playbackState = 'paused';
        }
        if (iconEl) iconEl.textContent = '▶️ चलाएं';
        if (eqEl) eqEl.classList.remove('playing');
        showToast("⏸️ ऑडियो पॉज़ किया गया", "info");
      }
    },

    seekAudioProgress: function (event, containerEl) {
      if (!audioState.isPlaying) return;
      const rect = containerEl.getBoundingClientRect();
      const clickX = event.clientX - rect.left;
      const pct = Math.max(0, Math.min(1, clickX / rect.width));
      audioState.currentTime = pct * audioState.totalDuration;
      window.AarogyamETailer.updateAudioProgressUI();
      showToast(`⏱️ समय: ${Math.round(pct * 100)}% पर सेट`, "info");
    },

    stopAllAudio: function () {
      audioState.isPlaying = false;
      audioState.isPaused = false;
      audioState.currentTime = 0;
      if (audioState.timerInterval) {
        clearInterval(audioState.timerInterval);
        audioState.timerInterval = null;
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (audioPlayer) {
        audioPlayer.pause();
        audioPlayer.loop = false;
        audioPlayer.currentTime = 0;
      }
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'none';
      }
      const fillEl = document.getElementById('universalAudioProgressFill');
      const curTimeEl = document.getElementById('audioCurrentTimeDisplay');
      const iconEl = document.getElementById('universalPlayPauseIcon');
      const eqEl = document.getElementById('activePlayerEqualizer');

      if (fillEl) fillEl.style.width = '0%';
      if (curTimeEl) curTimeEl.textContent = '00:00';
      if (iconEl) iconEl.textContent = '▶️ चलाएं';
      if (eqEl) eqEl.classList.remove('playing');
    },

    toggleAudioLesson: function (id, url, summary) {
      window.AarogyamETailer.playAudioWithProgressBar(id, 'ट्रेनिंग लेसन', 'आरोग्यम लीडर', summary, url);
    },

    playTutorialMasterAudio: function () {
      if (!('speechSynthesis' in window)) {
        alert('आपके ब्राउज़र में आवाज़ (Text-to-Speech) सपोर्ट नहीं है।');
        return;
      }

      const btnText = document.getElementById('masterAudioPlayText');
      const btnIcon = document.getElementById('masterAudioPlayIcon');

      if (window.speechSynthesis.speaking && window._masterAudioPlaying) {
        window.speechSynthesis.cancel();
        window._masterAudioPlaying = false;
        if (btnText) btnText.textContent = 'मास्टर ऑडियो सुनें';
        if (btnIcon) btnIcon.textContent = '▶️';
        return;
      }

      window.speechSynthesis.cancel();
      window._masterAudioPlaying = true;
      if (btnText) btnText.textContent = '⏸️ ऑडियो रोकें';
      if (btnIcon) btnIcon.textContent = '⏸️';

      const p = (window.location.pathname || '').toLowerCase();
      let text = "";

      if (p.includes('dairy') || (document.getElementById('diaryGrowthProjectionBox') !== null) || (document.getElementById('acRadarSpeedometerContainer') !== null)) {
        text = "नमस्ते साथियों! यह आपका AC रडार — टारगेट और टीम ट्री डैशबोर्ड है। यहाँ ऊपर दिए मासिक लक्ष्य बटन और लाइव क्लोजिंग टाइमर की मदद से आप अपना मास्टर टर्नओवर, रिटेल, G1 और टीम-2 टारगेट सेट कर सकते हैं। बीच का स्पीडोमीटर आपकी कुल लक्ष्य प्राप्ति की लाइव रफ्तार दिखाता है। और नीचे क्लाउड टीम नेटवर्क में आप अपना पूरा मल्टी-लेवल टीम ट्री, टीम 1 व टीम 2 का बैलेंस, डायरेक्ट G1 सदस्यों का टारगेट आवंटन, टर्नओवर रिपोर्ट और स्मार्ट टीम सलाह एक ही जगह देख सकते हैं!";
      } else if (p.includes('bahikhata') || (document.getElementById('kbCustomerList') !== null)) {
        text = "नमस्ते साथियों! आरोग्यम डिजिटल बहीखाता आपका 100% मुफ़्त और सुरक्षित खाता-बुक है। नीचे लाल रंग के '+ ग्राहक जोड़ें' बटन से ग्राहक का नाम व मोबाइल नंबर जोड़ें। ग्राहक के नाम पर क्लिक करके 'आपने दिए' यानी उधार या 'आपको मिले' यानी जमा दर्ज करें। WhatsApp रिमाइंडर बटन से ग्राहक को तुरंत डिजिटल हिसाब और पुष्टि लिंक जाती है, और पासबुक देखें बटन से ग्राहक की पूरी ऑनलाइन पासबुक कभी भी देख सकते हैं!";
      } else if (p.includes('todo') || (document.getElementById('todoKhataMasterBox') !== null)) {
        text = "नमस्ते साथियों! यह आपका आज का दैनिक टू-डू और एक्शन प्लानर है। यहाँ तीन बड़े मास्टर बॉक्स हैं: सबसे ऊपर लाल बॉक्स में आज की उधारी वसूली और बहीखाता फॉलो-अप है, बीच में हरे बॉक्स में आज किसको कॉल या WhatsApp करना है उसकी प्राथमिकता सूची है, और नीचे नीले बॉक्स में आपकी बातचीत का पूरा रिमार्क पासबुक सुरक्षित रहता है। हर काम 15-15 नामों के पेज और फ़िल्टर के साथ बेहद आसान है!";
      } else if (p.includes('followup') || (document.getElementById('tab-diary-followup') !== null)) {
        text = "नमस्ते साथियों! यह आपका 1-टैप स्मार्ट फॉलो-अप CRM इंजन है। यहाँ आपके सभी किसान और टीम साथी एक सूची में सेट होते हैं। विषय और उत्पाद चुनते ही आपका हिंदी संदेश खुद तैयार हो जाता है। केवल हरा बटन दबाते ही किसान को WhatsApp जाएगा और अगला नाम तुरंत स्क्रीन पर आ जाएगा। कॉल के बाद आप तुरंत बातचीत का रिमार्क भी दर्ज कर सकते हैं!";
      } else {
        // default myteam.html entry page
        text = "नमस्ते लीडर साथियों! माय टीम में आपका स्वागत है। यहाँ आप मात्र 30 सेकंड में किसी भी नए किसान या टीम साथी की सरल एंट्री कर सकते हैं। फ़ोन बुक या डायरी बटन से नंबर स्वतः भरें, श्रेणी चुनें और सुरक्षित करें। सुरक्षित करते ही आपका डेटा तुरंत फॉलो-अप, बहीखाता और रडार में जुड़ जाता है और आपको गेमिंग पॉइंट्स मिलते हैं!";
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'hi-IN';
      utterance.rate = 0.95;

      const voices = window.speechSynthesis.getVoices();
      const hiVoice = voices.find(v => v.lang && (v.lang.includes('hi') || v.lang.includes('HI')));
      if (hiVoice) utterance.voice = hiVoice;

      utterance.onend = function () {
        window._masterAudioPlaying = false;
        if (btnText) btnText.textContent = 'मास्टर ऑडियो सुनें';
        if (btnIcon) btnIcon.textContent = '▶️';
      };

      utterance.onerror = function () {
        window._masterAudioPlaying = false;
        if (btnText) btnText.textContent = 'मास्टर ऑडियो सुनें';
        if (btnIcon) btnIcon.textContent = '▶️';
      };

      window.speechSynthesis.speak(utterance);
    },

    playCustomAudio: function (lessonId) {
      let lessons = (publishedAudioLessons && publishedAudioLessons.length) ? publishedAudioLessons : ((catalogData && catalogData.audio_training_lessons) || []);
      try {
        const adminLessons = JSON.parse(localStorage.getItem('AI_ADMIN_AUDIO_LESSONS') || '[]');
        if (Array.isArray(adminLessons) && adminLessons.length) {
          lessons = adminLessons;
        }
      } catch (e) { }

      const found = lessons.find(l => l.id === lessonId);
      if (found && (found.summary || found.title)) {
        window.AarogyamETailer.playAudioWithProgressBar(lessonId, found.title, found.speaker || 'ट्रेनर', found.summary || found.title, found.audio_url || '');
      } else {
        showToast("⚠️ ऑडियो लोड हो रहा है...", "info");
      }
    },

    // ---------------------------------------------------------
    // GOOGLE VOICE / SPEECH-TO-TEXT (बोलकर डेटा टाइप करें)
    // ---------------------------------------------------------
    startVoiceInput: function (targetInputId, micButtonId) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) {
        alert("⚠️ आपके ब्राउज़र में Google Voice Typing (Speech Recognition) सपोर्ट उपलब्ध नहीं है। कृपया Chrome/Edge का उपयोग करें।");
        return;
      }

      const inputEl = document.getElementById(targetInputId);
      const btnEl = micButtonId ? document.getElementById(micButtonId) : null;
      if (!inputEl) return;

      if (isVoiceRecording && voiceRecognition) {
        voiceRecognition.stop();
        isVoiceRecording = false;
        if (btnEl) btnEl.classList.remove('listening');
        showToast("🛑 माइक बंद हुआ", "info");
        return;
      }

      try {
        voiceRecognition = new SpeechRecognition();
        voiceRecognition.lang = 'hi-IN'; // Default Hindi (also recognizes mixed Hinglish/English)
        voiceRecognition.continuous = false;
        voiceRecognition.interimResults = false;

        if (btnEl) btnEl.classList.add('listening');
        isVoiceRecording = true;
        showToast("🎙️ बोलिए... (हिंदी/English में)", "success");

        voiceRecognition.onresult = function (event) {
          const transcript = event.results[0][0].transcript;
          if (transcript) {
            if (inputEl.value) {
              inputEl.value = inputEl.value + ' ' + transcript;
            } else {
              inputEl.value = transcript;
            }
            showToast(`✅ टाइप हुआ: "${transcript}"`, "success");
          }
        };

        voiceRecognition.onerror = function (event) {
          console.warn("Voice input error:", event.error);
          isVoiceRecording = false;
          if (btnEl) btnEl.classList.remove('listening');
          showToast("⚠️ आवाज़ स्पष्ट नहीं थी, पुनः बोलें", "info");
        };

        voiceRecognition.onend = function () {
          isVoiceRecording = false;
          if (btnEl) btnEl.classList.remove('listening');
        };

        voiceRecognition.start();
      } catch (err) {
        console.error("SpeechRecognition start error:", err);
        isVoiceRecording = false;
        if (btnEl) btnEl.classList.remove('listening');
      }
    },

    playNextAudio: function () {
      autoPlayNextAudio();
    },

    playPrevAudio: function () {
      const prevLesson = getPrevAudioLesson(currentPlayingLessonId);
      if (prevLesson) {
        window.AarogyamETailer.playAudioWithProgressBar(
          prevLesson.id,
          prevLesson.title,
          prevLesson.speaker || 'आरोग्यम लीडर',
          prevLesson.summary || prevLesson.title,
          prevLesson.audio_url || ''
        );
      } else {
        showToast("ℹ️ यह पहला पाठ है", "info");
      }
    },

    filterTrainingHub: function (cat) {
      renderTrainingHub(cat);
    },

    renderTrainingHub: function () {
      renderTrainingHub();
    },

    shareTrainingWhatsApp: function (title, summary, lessonId) {
      const id = lessonId || currentPlayingLessonId || 'al_company_profile';
      const baseUrl = getPublicShareBaseUrl();
      const shareUrl = `${baseUrl}?audio=${encodeURIComponent(id)}&share_id=${encodeURIComponent(vault.share_id || 'AI000004')}`;
      const msg = `🎧 *आरोग्यम लीडरशिप मास्टरक्लास*\n\n📌 *${title || 'आरोग्यम मास्टरक्लास'}*\n\n${summary || ''}\n\n👉 *यहाँ क्लिक करके सीधे फ्री ऑडियो सुनें:*\n${shareUrl}`;
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
    },

    shareTrainingNative: function (title, summary, lessonId) {
      const id = lessonId || currentPlayingLessonId || 'al_company_profile';
      const baseUrl = getPublicShareBaseUrl();
      const shareUrl = `${baseUrl}?audio=${encodeURIComponent(id)}&share_id=${encodeURIComponent(vault.share_id || 'AI000004')}`;
      const msg = `🎧 *आरोग्यम लीडरशिप मास्टरक्लास*\n\n📌 *${title || 'आरोग्यम मास्टरक्लास'}*\n\n${summary || ''}\n\n👉 *यहाँ क्लिक करके सीधे फ्री ऑडियो सुनें:*\n${shareUrl}`;
      if (navigator.share) {
        navigator.share({
          title: title || 'आरोग्यम मास्टरक्लास',
          text: msg,
          url: shareUrl
        }).catch(() => { });
      } else {
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
      }
    },

    sendSolutionNative: function (probId) {
      if (!selectedProblem) return;
      const msg = selectedProblem.whatsapp_msg || `${selectedProblem.title}\n${(selectedProblem.products || []).join(' + ')}`;
      const shareUrl = getPublicShareBaseUrl();
      if (navigator.share) {
        navigator.share({
          title: selectedProblem.title || 'आरोग्यम नुस्खा',
          text: msg,
          url: shareUrl
        }).catch(() => { });
      } else {
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
      }
    },

    startPendingAudioPlay: function () {
      startPendingAudioPlay();
    },

    submitLeadAndPlayAudio: function (event) {
      submitLeadAndPlayAudio(event);
    },

    closeLeadCaptureModal: function () {
      const modal = document.getElementById('leadCaptureAudioModal');
      if (modal) modal.classList.remove('show');
    },

    sendAutoshipAlertWhatsApp: function (name, phone, month, gift) {
      const msg = `नमस्ते ${name} जी!\n\n🎁 आपके 6-Month Autoship का ${month}वां महीना पूरा हो रहा है। अगले महीने आपको *${gift}* 100% मुफ़्त मिलेगा!`;
      window.open(`https://api.whatsapp.com/send?phone=91${phone}&text=${encodeURIComponent(msg)}`, '_blank');
    },

    incrementDsr: function (key, val) {
      if (!vault.dsr_counters) vault.dsr_counters = {};
      vault.dsr_counters[key] = (vault.dsr_counters[key] || 0) + val;
      saveLocalVault();
      renderDsrCounters();
    },

    toggleTodoTask: function (idx) {
      if (vault.todo_tasks && vault.todo_tasks[idx]) {
        vault.todo_tasks[idx].done = !vault.todo_tasks[idx].done;
        saveLocalVault();
        renderTodoList();
      }
    },

    deleteTodoTask: function (idx) {
      if (vault.todo_tasks) {
        vault.todo_tasks.splice(idx, 1);
        saveLocalVault();
        renderTodoList();
      }
    },

    addTodoPrompt: function () {
      const title = prompt("नया टास्क दर्ज करें:");
      if (title && title.trim()) {
        vault.todo_tasks.unshift({
          id: 'td_' + Date.now(),
          title: title.trim(),
          date: new Date().toISOString().split('T')[0],
          done: false
        });
        saveLocalVault();
        renderTodoList();
      }
    },

    filterSurveyProblems: function (query) {
      renderCategoryProblems(query);
    },

    setCustomCycleDate: function (val) {
      vault.custom_cycle_end_date = val;
      saveLocalVault();
      updateClosingTimers();
    },

    // Marketing Engine Actions
    selectMktLandingPage: function (lpId) {
      selectedMktLpId = lpId;
      renderMktLandingPages();
      updateMktMessagePreview();
      showToast("✅ लैंडिंग पेज चुना गया!", "info");
    },

    onMktCategoryChange: function (catId) {
      populateMktHookTemplatesDropdown(catId);
      updateMktMessagePreview();
    },

    onMktTemplateSelect: function (tmplId) {
      updateMktMessagePreview();
    },

    shareMktWhatsAppBroadcast: function () {
      const msg = document.getElementById('mktMessageBox')?.value || '';
      if (!msg.trim()) {
        showToast("⚠️ संदेश खाली है", "info");
        return;
      }
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
    },

    shareMktNative: function () {
      const msg = document.getElementById('mktMessageBox')?.value || '';
      const link = document.getElementById('mktReferralLinkDisplay')?.value || window.location.href;
      if (navigator.share) {
        navigator.share({
          title: 'आरोग्यम इंडिया — स्मार्ट ई-टेलर बिज़नेस',
          text: msg,
          url: link
        }).catch(() => { });
      } else {
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
      }
    },

    copyMktFullMessage: function () {
      const msg = document.getElementById('mktMessageBox')?.value || '';
      if (!msg) return;
      navigator.clipboard.writeText(msg).then(() => {
        showToast("📋 पूरा संदेश कॉपी हो गया!", "success");
      }).catch(() => {
        showToast("📋 मैसेज कॉपी हुआ", "info");
      });
    },

    copyMktReferralLink: function () {
      const link = document.getElementById('mktReferralLinkDisplay')?.value || '';
      if (!link) return;
      navigator.clipboard.writeText(link).then(() => {
        showToast("📋 रेफरल लिंक कॉपी हो गया!", "success");
      }).catch(() => {
        showToast("📋 लिंक कॉपी हुआ", "info");
      });
    },

    previewMktLandingPage: function () {
      const link = document.getElementById('mktReferralLinkDisplay')?.value || '';
      if (link) {
        window.open(link, '_blank');
      }
    },

    filterMktRecipients: function (cat) {
      renderMktRecipients(cat);
    },

    sendMktToIndividual: function (phone, name) {
      const msg = document.getElementById('mktMessageBox')?.value || '';
      let personalizedMsg = msg;
      if (name) {
        personalizedMsg = personalizedMsg.replace('किसान मित्र', name).replace('{name}', name);
      }
      const cleanPhone = (phone || '').replace(/[^0-9]/g, '');
      const url = cleanPhone ?
        `https://api.whatsapp.com/send?phone=91${cleanPhone}&text=${encodeURIComponent(personalizedMsg)}` :
        `https://api.whatsapp.com/send?text=${encodeURIComponent(personalizedMsg)}`;
      window.open(url, '_blank');
    },

    manualSyncNow: function () {
      syncVaultToCloud(false);
    }
  };

  // -------------------------------------------------------------
  // 15.1 REMOTE ADMIN CONFIG & CLOSING DATE SYNC (ZERO EGRESS)
  // -------------------------------------------------------------
  async function syncRemoteAdminSettings() {
    try {
      try {
        const lastSync = Number(sessionStorage.getItem('AI_SITE_CONFIGS_SYNC_TS') || 0);
        if (lastSync && (Date.now() - lastSync < 900000) && localStorage.getItem('AI_ADMIN_SMART_ETAILER_CONFIG')) {
          return;
        }
      } catch (_) { }

      const client = getActiveDbClient();
      if (client) {
        const { data } = await client
          .from('site_configs')
          .select('key, value');

        if (data && Array.isArray(data)) {
          try { sessionStorage.setItem('AI_SITE_CONFIGS_SYNC_TS', String(Date.now())); } catch (_) { }
          data.forEach(row => {
            if (row.key === 'smart_etailer_config' && row.value) {
              const remoteConfig = row.value;
              let prevCycleKey = '';
              try { prevCycleKey = String((JSON.parse(localStorage.getItem('AI_ADMIN_SMART_ETAILER_CONFIG') || '{}')).active_cycle_key || ''); } catch (_) { }
              localStorage.setItem('AI_ADMIN_SMART_ETAILER_CONFIG', JSON.stringify(remoteConfig));
              const mob = getUserMobile();
              if (remoteConfig.cycle_reset_token && mob) {
                const processedKey = 'AI_PROCESSED_CYCLE_RESET_' + mob;
                if (localStorage.getItem(processedKey) !== String(remoteConfig.cycle_reset_token)) {
                  localStorage.setItem(processedKey, String(remoteConfig.cycle_reset_token));
                  closeCurrentCycleFinal('admin', true);
                }
              }
              if (remoteConfig.official_cycle_end_date) {
                vault.custom_cycle_end_date = remoteConfig.official_cycle_end_date.split('T')[0];
                const customCycleInput = document.getElementById('customCycleDateInput');
                if (customCycleInput) customCycleInput.value = vault.custom_cycle_end_date;
                updateClosingTimers();
              }
              renderCycleAndQuarterSection();
              const nextCycleKey = String(remoteConfig.active_cycle_key || '');
              const curSnapCycle = window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.getLatestSnapshot === 'function'
                ? String(window.AarogyamTeamNetwork.getLatestSnapshot()?.self_target?.cycle_key || '')
                : '';
              if ((nextCycleKey && nextCycleKey !== prevCycleKey) || (nextCycleKey && curSnapCycle && curSnapCycle !== nextCycleKey)) {
                if (window.AarogyamTeamNetwork && typeof window.AarogyamTeamNetwork.refreshCloudRadarUI === 'function') {
                  window.AarogyamTeamNetwork.refreshCloudRadarUI(false);
                } else {
                  renderGrowthProjection();
                }
              }
              if (remoteConfig.announcement_ticker) {
                const tickerEl = document.getElementById('liveAnnouncementTicker');
                const tickerElTrack = document.getElementById('home-live-ticker-track');
                if (tickerEl) tickerEl.textContent = remoteConfig.announcement_ticker;
                if (tickerElTrack) tickerElTrack.textContent = remoteConfig.announcement_ticker;
              }
            } else if (row.key === 'custom_business_plans' && row.value) {
              localStorage.setItem('AI_ADMIN_CUSTOM_PLANS', JSON.stringify(row.value));
              renderCustomPlansAndOffers();
            } else if (row.key === 'marketing_categories' && row.value) {
              localStorage.setItem('AI_ADMIN_MARKETING_CATEGORIES', JSON.stringify(row.value));
              if (document.getElementById('tab-marketing')?.classList.contains('active')) {
                renderMarketingModule();
              }
            } else if (row.key === 'audio_lessons' && row.value) {
              localStorage.setItem('AI_ADMIN_AUDIO_LESSONS', JSON.stringify(row.value));
            }
          });
        }
      }
    } catch (err) { }
  }

  // -------------------------------------------------------------
  // 16. INIT ENGINE CALL ON DOM READY
  // -------------------------------------------------------------
  async function syncAllDirectReferralsToDiaryAsync(force) {
    try {
      const myMob = getUserMobile();
      const myShareId = getAppUserShareId();
      const myProfileId = getAppUserProfileId();
      if (!myMob && !myShareId) return 0;
      const syncKey = 'AI_FOLLOWUP_DIRECT_REFS_SYNC_' + (myMob || myShareId);
      const lastTs = Number(sessionStorage.getItem(syncKey) || 0);
      if (!force && lastTs && (Date.now() - lastTs < 300000)) return 0;
      sessionStorage.setItem(syncKey, String(Date.now()));

      const isUuid = (str) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(str || ''));
      const orParts = [];
      if (myShareId && myShareId !== 'GUEST') orParts.push(`referral_code.eq.${encodeURIComponent(myShareId)}`);
      if (/^[0-9]{10}$/.test(myMob)) orParts.push(`referral_mobile.eq.${encodeURIComponent(myMob)}`);
      if (myProfileId && isUuid(myProfileId)) orParts.push(`referred_by.eq.${encodeURIComponent(myProfileId)}`);
      if (!orParts.length || typeof fetch !== 'function') return 0;

      const allProfs = [];
      let offset = 0;
      const batchSize = 1000;
      while (offset < 10000) {
        const qUrl = `https://qjhjrzsnrtahmhswxyvb.supabase.co/rest/v1/profiles?or=(${orParts.join(',')})&select=id,full_name,mobile,State,district,share_id,interest,occupation,registration_source,is_active,role,membership_level,created_at&order=created_at.desc&limit=${batchSize}&offset=${offset}`;
        const res = await fetch(qUrl, { headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY } });
        if (!res.ok) break;
        const rows = await res.json().catch(() => []);
        if (!Array.isArray(rows) || rows.length === 0) break;
        allProfs.push(...rows);
        if (rows.length < batchSize) break;
        offset += batchSize;
      }

      if (!allProfs.length) return 0;
      localStorage.setItem('AI_DIRECT_REFERRALS_CACHE', JSON.stringify(allProfs));

      const entries = getLocalDiaryEntries();
      const byMob = new Map();
      entries.forEach(e => {
        const m = sanitize10DigitMobile(e.mobile || '');
        if (m.length === 10) byMob.set(m, e);
      });

      let changed = false;
      allProfs.forEach(p => {
        if (!p || String(p.registration_source || '').toUpperCase() === 'DELETED_BY_ADMIN') return;
        const m = sanitize10DigitMobile(p.mobile || '');
        if (m.length !== 10 || m === myMob) return;
        const act = Boolean(p.is_active === true || p.is_active === 'true' || p.role === 'admin' || p.membership_level === 'vip');
        const cfStatus = act ? 'aarogyam_active' : 'aarogyam_inactive';
        const existing = byMob.get(m);
        if (existing) {
          if (existing.is_active !== act || !existing.is_referral_lead || existing.custom_filter === 'aarogyam_active' || existing.custom_filter === 'aarogyam_inactive' || !existing.custom_filter) {
            existing.is_active = act;
            existing.is_referral_lead = true;
            if (!existing.custom_filter || existing.custom_filter === 'aarogyam_active' || existing.custom_filter === 'aarogyam_inactive') {
              existing.custom_filter = cfStatus;
            }
            if (p.share_id && !existing.share_id) {
              existing.share_id = p.share_id;
              existing.aarogyam_id = p.share_id;
            }
            changed = true;
          }
        } else {
          const item = {
            id: 'ref_' + (p.id || m),
            name: p.full_name || m,
            mobile: m,
            place: [p.district, p.State].filter(Boolean).join(', ') || 'ऑनलाइन रेफ़रल',
            type: 'customer',
            is_referral_lead: true,
            is_active: act,
            role: p.role || 'user',
            membership_level: p.membership_level || '',
            aarogyam_id: p.share_id || ('AI' + m.slice(-6)),
            share_id: p.share_id || '',
            custom_filter: cfStatus,
            need: p.interest || p.occupation || 'ऑनलाइन रेफ़रल',
            source: p.registration_source || 'referral_link',
            distributor_mobile: myMob,
            referred_by: myShareId,
            created_at: p.created_at || new Date().toISOString(),
            followup_done: false,
            activity_log: []
          };
          entries.unshift(item);
          byMob.set(m, item);
          changed = true;
        }
      });

      if (changed) {
        saveLocalDiaryEntries(entries);
      }
      renderDiaryFollowups();
      if (force && typeof showToast === 'function') {
        showToast(`✅ कुल ${allProfs.length} Share ID रेफ़रल Follow-up डायरी में सिंक हो गए!`, 'success');
      }
      return allProfs.length;
    } catch (_) {
      return 0;
    }
  }

  async function initEngine() {
    loadLocalVault();
    try {
      if (document.getElementById('kbCustomerList') || document.getElementById('tab-diary-ledger')) {
        renderKhatabookPro();
      }
    } catch (_) { }
    // Comprehensive Auto-Purge of Legacy Test / Dummy Seeds across ALL localStorage keys
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('AI_KHATABOOK') || k.startsWith('AAROGYAM_') || k.startsWith('AI_KB_') || k.startsWith('AI_DIARY_'))) {
          try {
            const raw = localStorage.getItem(k);
            if (raw && (raw.startsWith('[') || raw.startsWith('{'))) {
              let items = JSON.parse(raw);
              if (Array.isArray(items)) {
                const cleaned = items.filter(it => {
                  const cName = ((it.customer_name || it.name || '') + '').toLowerCase();
                  const mob = ((it.customer_mobile || it.mobile || '') + '').replace(/\D/g, '');
                  const amt = Number(it.amount) || 0;
                  const id = (it.id || '') + '';
                  const sc = (it.short_code || '') + '';
                  const isDummy = id.includes('seed') ||
                    cName.includes('netsurf customer') ||
                    cName.includes('rajesh') ||
                    (cName === 'aarogyam' && amt === 0) ||
                    amt === 124294 ||
                    mob === '7976655444' || mob === '7976655443' || mob === '9999999999' ||
                    sc === 'NC124K' || sc === 'AGM001';
                  return !isDummy;
                });
                localStorage.setItem(k, JSON.stringify(cleaned));
              }
            }
          } catch (_) { }
        }
      }
    } catch (_) { }

    // Strict Per-User Data Isolation & Fake-ID Self-Healing Guard on My Team Startup
    const isProfileVerified = await (async function verifyMyTeamRealProfileAndPurgeLeaks() {
      try {
        const mob = getUserMobile();
        if (!mob || mob.length !== 10) return true;

        const isAdminMob = (mob === '7974422572' || mob === '7049294111');
        const ADMIN_MASTER_UUID = '52ef705c-bb45-4137-bee4-a3f8df73b676';
        const isUuid = (val) => Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(val).trim()));

        // 1. Purge any previously leaked admin (7974422572) or foreign-owner rows from non-admin local diary
        if (!isAdminMob) {
          try {
            const localEntries = getLocalDiaryEntries();
            if (Array.isArray(localEntries) && localEntries.length > 0) {
              const cleaned = localEntries.filter(e => {
                if (!e || typeof e !== 'object') return false;
                const dMob = sanitize10DigitMobile(e.distributor_mobile || '');
                if (dMob === '7974422572') return false;
                if (dMob && dMob !== mob) return false;
                if (String(e.referred_by || '').toUpperCase() === 'AI000004' && e.source === 'smart_diary' && dMob !== mob) return false;
                return true;
              });
              if (cleaned.length !== localEntries.length) {
                localStorage.setItem(getDiaryStorageKey(), JSON.stringify(cleaned));
                localStorage.removeItem('AI_CLOUD_SURVEYS_CACHE');
                sessionStorage.removeItem('AI_SURVEYS_HYDRATED_' + mob);
                console.warn(`[MyTeam Isolation] Purged ${localEntries.length - cleaned.length} leaked admin/foreign diary entries for ${mob}`);
              }
            }
            const cachedRefRaw = localStorage.getItem('AI_DIRECT_REFERRALS_CACHE');
            if (cachedRefRaw && cachedRefRaw.includes('7974422572')) {
              localStorage.removeItem('AI_DIRECT_REFERRALS_CACHE');
            }
          } catch (_) {}
        }

        // 2. Check if stored user profile has a real Supabase UUID (not a fake 'AI_...' local ID)
        let hasFakeOrMissingUuid = false;
        const realUuid = getAppUserProfileId();
        if (!realUuid || !isUuid(realUuid) || (!isAdminMob && realUuid.toLowerCase() === ADMIN_MASTER_UUID)) {
          hasFakeOrMissingUuid = true;
        } else {
          try {
            const uRaw = JSON.parse(localStorage.getItem('AI_USER') || localStorage.getItem('AI_PROFILE') || '{}');
            if (uRaw && typeof uRaw.id === 'string' && uRaw.id.startsWith('AI_')) {
              hasFakeOrMissingUuid = true;
            }
          } catch (_) {}
        }

        if (!hasFakeOrMissingUuid) return true;

        // 3. Verify directly against Supabase profiles table
        if (typeof fetch !== 'function' || typeof SUPABASE_URL === 'undefined') return true;
        const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (_) {} }, 6000) : null;
        const res = await fetch(`${SUPABASE_URL}/rest/v1/profiles?mobile=eq.${encodeURIComponent(mob)}&select=id,full_name,mobile,share_id,referral_code,referred_by,role,is_active,membership_level,district,address&order=is_active.desc,created_at.desc&limit=1`, {
          method: 'GET',
          cache: 'no-store',
          signal: ctrl ? ctrl.signal : undefined,
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY }
        });
        if (timer) clearTimeout(timer);
        if (!res.ok) return true;

        const rows = await res.json();
        const realProfile = Array.isArray(rows) && rows[0] && isUuid(rows[0].id) ? rows[0] : null;

        if (realProfile) {
          try {
            localStorage.setItem('AI_USER', JSON.stringify(realProfile));
            localStorage.setItem('AI_PROFILE', JSON.stringify(realProfile));
            localStorage.setItem('UCAS_USER', JSON.stringify(realProfile));
            if (realProfile.share_id) {
              localStorage.setItem('user_share_id', realProfile.share_id);
              localStorage.setItem('aarogyam_user_share_id', realProfile.share_id);
            }
            if (realProfile.full_name) {
              localStorage.setItem('aim_user_name', realProfile.full_name);
              localStorage.setItem('user_name', realProfile.full_name);
              localStorage.setItem('aarogyam_user_name', realProfile.full_name);
            }
            const sess = JSON.parse(localStorage.getItem('AI_SESSION') || '{}');
            sess.userId = realProfile.id;
            sess.user_id = realProfile.id;
            sess.mobile = mob;
            sess.share_id = realProfile.share_id || '';
            sess.active = true;
            localStorage.setItem('AI_SESSION', JSON.stringify(sess));
          } catch (_) {}
          return true;
        }

        // 4. FAKE LOCAL LOGIN CONFIRMED (0 rows in Supabase profiles): Wipe fake auth & force real registration!
        window.__AI_MYTEAM_FAKE_SESSION_BLOCKED = true;
        try {
          [
            'AI_USER', 'AI_PROFILE', 'UCAS_USER', 'AI_SESSION',
            'aim_user_mobile', 'user_phone', 'aarogyam_user_phone', 'SAKHI_USER_PHONE',
            'aarogyam_user_registered', 'user_share_id', 'aarogyam_user_share_id',
            'AI_DIRECT_REFERRALS_CACHE', 'AI_CLOUD_SURVEYS_CACHE'
          ].forEach(k => localStorage.removeItem(k));
          sessionStorage.removeItem('AI_SURVEYS_HYDRATED_' + mob);
          sessionStorage.removeItem('AI_CLOUD_HYDRATED_' + mob);
        } catch (_) {}

        if (typeof window.openGuestLoginModal === 'function') {
          window.openGuestLoginModal(() => {
            window.__AI_MYTEAM_FAKE_SESSION_BLOCKED = false;
            window.location.reload();
          }, {
            force: true,
            compulsory: true,
            prefillMobile: mob,
            source: 'MyTeamVerification',
            title: '🔒 प्रोफाइल सत्यापन आवश्यक',
            subtitle: 'आपका खाता सर्वर पर पंजीकृत नहीं मिला। कृपया अपना सही मोबाइल नंबर और नाम डालकर पंजीकरण पूरा करें।'
          });
        } else {
          alert('⚠️ आपका खाता सर्वर पर पंजीकृत नहीं है। कृपया पहले सही मोबाइल नंबर और नाम से रजिस्टर करें।');
          window.location.href = '/registration.html?mobile=' + encodeURIComponent(mob);
        }
        return false;
      } catch (e) {
        console.warn('MyTeam profile verification notice:', e);
        return true;
      }
    })();
    if (!isProfileVerified) return;

    // Initialize Smart Business Diary Components
    cleanupAutoInjectedDiaryEntries();
    updateDiaryHeroLevel();
    render8LevelLockGrid();
    renderEntryPageContactList(1);
    renderDiaryLedger();
    try { initDualTimers(); } catch (_) { }
    try { renderCycleAndQuarterSection(); } catch (_) { }
    loadKbEntriesFromSupabase();
    const sMob = getUserMobile();
    if (!sMob || sessionStorage.getItem('AI_SURVEYS_HYDRATED_' + sMob) !== '1') {
      if (sMob) sessionStorage.setItem('AI_SURVEYS_HYDRATED_' + sMob, '1');
      loadCloudSurveysIntoDiary();
    }
    try {
      await loadDiaryFromVaultAsync(false);
      await checkAndRunWhatsAppDailyBackupAsync(false);
    } catch (_) { }
    try {
      window.addEventListener('ai-team-security-unlocked', () => {
        loadDiaryFromVaultAsync(false).then(() => checkAndRunWhatsAppDailyBackupAsync(false)).catch(() => { });
      });
    } catch (_) { }
    try { renderCycleAndQuarterSection(); } catch (_) { }
    try { updateCloudBackupStatusBanner(); } catch (_) { }
    renderDirectTeamCards();
    renderDiaryFollowups();
    if (document.getElementById('diaryFollowupList')) {
      syncAllDirectReferralsToDiaryAsync(false).catch(() => { });
    }
    try {
      await loadFollowupHubCatalogData();
    } catch (_) { }
    setTimeout(() => {
      const hubMainSubject = document.getElementById('hubMainSubjectSelect')?.value || 'crop_doctor';
      handleMainSubjectChange(hubMainSubject);
      populateDiarySubItemDropdown(hubMainSubject);
      updateHubQueueProgressUI();
    }, 50);
    populateCustomFilterDropdowns();
    renderTodoPlanner();
    renderIncomeTarget();
    renderCashflowSummary();
    initTheme();
    initUserProfile();
    await loadDiagnosisCatalog();
    initDualTimers();
    renderAllViews();
    setupMidnightAutoSyncSchedule();
    syncRemoteAdminSettings();

    checkIncomingKhataShortCode();
    // Check URL search parameters for initial tab routing & Smart Deep-Links (Zero reload lag)
    try {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      const audioParam = params.get('audio');

      if (audioParam) {
        switchTab('tab-training');
        setTimeout(() => {
          handleDeepLinkedAudio(audioParam);
        }, 400);
      } else if (tab) {
        const targetTabId = tab.startsWith('tab-') ? tab : ('tab-' + tab);
        switchTab(targetTabId);
      }

      // Handle Direct Contact Auto-Fill from Phonebook Navigation
      const autofillMobile = params.get('autofillMobile');
      const autofillName = params.get('autofillName');
      const autofillPlace = params.get('autofillPlace');
      const openAddParty = params.get('openAddParty');
      const openCust = params.get('openCustomer') || params.get('customer');
      if (openCust && typeof openCustomerLedger === 'function') {
        setTimeout(() => {
          openCustomerLedger(openCust);
        }, 400);
      }

      if (autofillMobile || autofillName) {
        setTimeout(() => {
          if (openAddParty && typeof openAddPartyModal === 'function') {
            openAddPartyModal();
            if (document.getElementById('kbPartyMobile')) document.getElementById('kbPartyMobile').value = autofillMobile || '';
            if (document.getElementById('kbPartyName')) document.getElementById('kbPartyName').value = autofillName || '';
            if (document.getElementById('kbPartyPlace')) document.getElementById('kbPartyPlace').value = autofillPlace || '';
            if (autofillMobile && typeof handleKbMobileAutoLookup === 'function') {
              handleKbMobileAutoLookup(autofillMobile);
            }
          } else {
            if (document.getElementById('diaryInputMobile')) document.getElementById('diaryInputMobile').value = autofillMobile || '';
            if (document.getElementById('diaryInputName')) document.getElementById('diaryInputName').value = autofillName || '';
            if (document.getElementById('diaryInputPlace')) document.getElementById('diaryInputPlace').value = autofillPlace || '';
            const diaryForm = document.getElementById('smartDiaryForm');
            if (diaryForm) {
              diaryForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }
          // Clean query parameters from URL so browser refreshes do NOT re-fill stale data
          try {
            const cleanUrl = window.location.pathname + (window.location.hash || '');
            window.history.replaceState({}, document.title, cleanUrl);
          } catch (_) { }
        }, 500);
      }
    } catch (e) { }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initEngine);
  } else {
    initEngine();
  }

})(window, document);


// Auto-play page audio greeting (with interaction fallback)
setTimeout(() => {
  try {
    if (typeof window.playPageAudioGreeting === 'function') {
      window.playPageAudioGreeting(true);
    } else if (typeof window.togglePageAudioGreeting === 'function') {
      const startAudioOnce = () => {
        try { window.togglePageAudioGreeting(); } catch (_) { }
        document.removeEventListener('click', startAudioOnce);
        document.removeEventListener('touchstart', startAudioOnce);
      };
      document.addEventListener('click', startAudioOnce, { once: true });
      document.addEventListener('touchstart', startAudioOnce, { once: true });
    }
  } catch (_) { }
}, 1200);


// Auto-check incoming Khata token on load
setTimeout(() => {
  try {
    if (window.AarogyamETailer && typeof window.AarogyamETailer.checkIncomingKhataShortCode === 'function') {
      window.AarogyamETailer.checkIncomingKhataShortCode();
    }
  } catch (_) { }
}, 300);
