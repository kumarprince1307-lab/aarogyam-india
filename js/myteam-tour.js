/**
 * ====================================================================
 * AAROGYAM INDIA - MY TEAM IMMERSIVE SPOTLIGHT GUIDED TOUR
 * Version: 29.0 - Updated AC Radar Speedometers, Income Calculator & Follow-Up Hub
 * ====================================================================
 */

(function () {
  'use strict';

  const TOUR_STORAGE_KEY = 'AAROGYAM_MYTEAM_TOUR_V30';

  // 1. Detect active sub-page
  function getPageType() {
    const p = (window.location.pathname || '').toLowerCase();
    if (p.includes('bahikhata')) return 'bahikhata';
    if (p.includes('followup')) return 'followup';
    if (p.includes('todo')) return 'todo';
    if (p.includes('dairy')) return 'dairy';
    return 'entry'; // default myteam.html
  }

  // 2. Define page-specific tour steps (100% matched with Hindi TTS Audio)
  const tourConfigs = {
    bahikhata: [
      {
        target: '#kbCustomerSearchInput, .kb-search-container, .kb-ledger-header',
        title: '🔍 ग्राहक खोजें व फ़िल्टर',
        desc: 'यहाँ किसी भी किसान या सप्लायर का नाम या मोबाइल नंबर टाइप करके उसका खाता 1 सेकंड में खोजें।',
        audioText: 'कदम एक: ग्राहक खोजें। यहाँ किसी भी किसान या सप्लायर का नाम या मोबाइल नंबर टाइप करके उसका खाता तुरंत खोजें।',
        badge: 'कदम 1 / 5'
      },
      {
        target: '.kb-balance-summary-card, #kbSummaryBalanceCard, .kb-party-tabs',
        title: '💰 उधारी व जमा का कुल हिसाब',
        desc: 'आप देंगे यानी उधार और आपको मिलेंगे यानी जमा का लाइव योग यहाँ हमेशा पारदर्शी दिखता है।',
        audioText: 'कदम दो: उधारी व जमा का कुल हिसाब। आप देंगे यानी उधार और आपको मिलेंगे यानी जमा का लाइव योग यहाँ हमेशा सही व पारदर्शी दिखता है।',
        badge: 'कदम 2 / 5'
      },
      {
        target: '#kbCustomerList, .kb-customer-item, #kbEmptyState',
        title: '📖 ग्राहकों की खाता सूची',
        desc: 'यहाँ आपके सभी ग्राहकों की लिस्ट है। किसी भी नाम पर क्लिक करके उसका पूरा ऑनलाइन लेज़र देखें।',
        audioText: 'कदम तीन: खाता सूची। यहाँ आपके सभी ग्राहकों की लिस्ट है। किसी भी नाम पर क्लिक करके उसका पूरा ऑनलाइन लेज़र और लेनदेन देखें।',
        badge: 'कदम 3 / 5'
      },
      {
        target: '#kbMainFabBtn, .kb-fab-btn, button[onclick*="kbOpenAddPartyModal"]',
        title: '➕ नया ग्राहक जोड़ें (Khatabook स्टाइल)',
        desc: 'नीचे दाएँ लाल बटन को दबाकर तुरंत नया ग्राहक जोड़ें, और उधार या जमा दर्ज करें!',
        audioText: 'कदम चार: नया ग्राहक जोड़ें। नीचे दाएँ लाल बटन को दबाकर तुरंत नया ग्राहक जोड़ें और खाता शुरू करें।',
        badge: 'कदम 4 / 5'
      },
      {
        target: '#myTeamQuickNavGrid, .smart-hub-nav-grid',
        title: '🚀 क्विक नेविगेशन ग्रिड',
        desc: 'यहाँ से 1-क्लिक में सरल किसान एंट्री, 1-टैप फॉलो-अप, To-Do कार्य सूची या AC रडार में जाएँ।',
        audioText: 'कदम पांच: क्विक नेविगेशन। यहाँ से 1-क्लिक में माय टीम के किसी भी अन्य पेज पर आसानी से जा सकते हैं।',
        badge: 'कदम 5 / 5'
      }
    ],
    followup: [
      {
        target: '#selectAllFollowupCheckbox, #tab-diary-followup, #followupQueueControls',
        title: '⚡ 1-टैप स्मार्ट फॉलो-अप व सभी को चुनें',
        desc: 'यहाँ आपके सभी किसान व टीम साथी पेज-वाइज कतार में दिखते हैं। Select All दबाते ही सभी पेज के संपर्क एक साथ चयन हो जाते हैं!',
        audioText: 'कदम एक: 1-टैप स्मार्ट फॉलो-अप सीआरएम। यहाँ आपके सभी किसान और साथी कतार में होते हैं, और सेलेक्ट ऑल से सभी पेज के संपर्क एक साथ चुने जा सकते हैं।',
        badge: 'कदम 1 / 5'
      },
      {
        target: '#hubMainSubjectSelect, #hubSubItemSelect, .message-subject-selector',
        title: '🎯 विषय, कस्टम संदेश व इमेज चुनें',
        desc: 'Subject में साफ इंग्लिश श्रेणी (जैसे Health Products, Custom Messages, Suvichar) चुनें और Sub-Category से तुरंत तैयार हिंदी संदेश व फोटो पाएं। नया कस्टम मैसेज ऊपर दिए नीले बटन से बनता है।',
        audioText: 'कदम दो: संदेश का विषय व कस्टम मैसेज चुनें। मुख्य सूची से हेल्थ प्रोडक्ट्स, सुविचार या कस्टम मैसेजेस चुनें और सब-कैटेगरी से अपना सहेजा हुआ संदेश तुरंत भेजें।',
        badge: 'कदम 2 / 5'
      },
      {
        target: '#btnHubSendWa, .btn-royal-green',
        title: '🟢 1-टैप WhatsApp & Next',
        desc: 'इस हरे बटन को दबाते ही किसान को WhatsApp मैसेज (व फोटो सहित) जाएगा और स्क्रीन पर अगला संपर्क तुरंत आ जाएगा!',
        audioText: 'कदम तीन: 1-टैप व्हाट्सएप एंड नेक्स्ट। हरा बटन दबाते ही संदेश खुलेगा और स्क्रीन पर अगला संपर्क अपने आप आ जाएगा।',
        badge: 'कदम 3 / 5'
      },
      {
        target: '#btnHubSendSms, .btn-royal-blue',
        title: '🔵 1-टैप SMS & Next',
        desc: 'यदि ग्राहक के पास इंटरनेट या WhatsApp नहीं है, तो इस नीले बटन से सीधा साधारण SMS भेजें।',
        audioText: 'कदम चार: 1-टैप साधारण एसएमएस। इंटरनेट न होने पर नीले बटन से सीधा सिम द्वारा टेक्स्ट एसएमएस भेजें।',
        badge: 'कदम 4 / 5'
      },
      {
        target: '#myTeamQuickNavGrid, .smart-hub-nav-grid',
        title: '🚀 क्विक नेविगेशन ग्रिड',
        desc: 'यहाँ से 1-क्लिक में सरल किसान एंट्री, बहीखाता (उधारी-जमा), To-Do कार्य सूची या AC रडार में जाएँ।',
        audioText: 'कदम पांच: क्विक नेविगेशन। यहाँ से 1-क्लिक में माय टीम के किसी भी पेज पर जाएँ।',
        badge: 'कदम 5 / 5'
      }
    ],
    entry: [
      {
        target: '#myTeamFormCard, #smartDiaryForm',
        title: '👋 My Team — सरल किसान व टीम एंट्री!',
        desc: 'यह आपकी मुख्य कार्य स्क्रीन है। यहाँ से आप 30 सेकंड में किसी भी नए किसान या टीम साथी की प्रविष्टि दर्ज कर सकते हैं।',
        audioText: 'कदम एक: सरल किसान व टीम एंट्री। यह आपकी मुख्य कार्य स्क्रीन है। यहाँ 30 सेकंड में किसी भी नए किसान या साथी की प्रविष्टि दर्ज करें।',
        badge: 'कदम 1 / 5'
      },
      {
        target: '.entity-toggle-wrap, #btnEntityCustomer',
        title: '🌾 ग्राहक या टीम साथी चुनें',
        desc: 'यहाँ से आसानी से चुनें: 🌾 किसान ग्राहक, 🤝 टीम साथी (NetSurf डिस्ट्रीब्यूटर), या 🎁 6-महीने ऑटोशिप ग्राहक।',
        audioText: 'कदम दो: श्रेणी चुनें। यहाँ से किसान ग्राहक, नेटसर्फ टीम साथी या 6-महीने ऑटोशिप का चयन करें।',
        badge: 'कदम 2 / 5'
      },
      {
        target: '.contact-dock-box, button[onclick*="openDiaryContactPicker"]',
        title: '⚡ त्वरित संपर्क चुनें (Auto-Fill)',
        desc: 'नंबर याद रखने की ज़रूरत नहीं! अपनी डायरी, फ़ोन बुक या रेफरल्स से 1-क्लिक में नाम व नंबर स्वतः भरें।',
        audioText: 'कदम तीन: त्वरित संपर्क चुनें। फ़ोन बुक या डायरी बटन से 1-क्लिक में नाम व मोबाइल नंबर स्वतः भरें।',
        badge: 'कदम 3 / 5'
      },
      {
        target: '#btnSubmitDiaryEntry',
        title: '💾 1-क्लिक में सुरक्षित करें',
        desc: 'इस नीले बटन को दबाते ही आपकी प्रविष्टि सुरक्षित हो जाएगी और फॉलो-अप व बहीखाता में जुड़ जाएगी।',
        audioText: 'कदम चार: सुरक्षित करें। नीला बटन दबाते ही प्रविष्टि सुरक्षित हो जाएगी और आपको गेमिंग पॉइंट्स मिलेंगे।',
        badge: 'कदम 4 / 5'
      },
      {
        target: '#myTeamQuickNavGrid, .smart-hub-nav-grid',
        title: '🚀 4 बड़े क्विक नेविगेशन कार्ड्स',
        desc: 'यहाँ से 1-क्लिक में 📕 बहीखाता, ⚡ स्मार्ट फॉलो-अप, 📋 To-Do कार्य सूची और 🎁 AC रडार खोलें!',
        audioText: 'कदम पांच: क्विक नेविगेशन ग्रिड। यहाँ से 1-क्लिक में बहीखाता, फॉलो-अप, टू-डू और AC रडार में जाएँ।',
        badge: 'कदम 5 / 5'
      }
    ],
    todo: [
      {
        target: '#todoKhataMasterBox, .todo-box-khata',
        title: '🔴 1. उधारी वसूली व बही खाता फॉलो-अप',
        desc: 'यहाँ उन सभी ग्राहकों की 15-15 की सूची है जिनसे उधारी लेनी है। 1-क्लिक में बहीखाता खोलें और WhatsApp रिमाइंडर भेजें।',
        audioText: 'कदम एक: उधारी वसूली व बही खाता। सबसे ऊपर लाल बॉक्स में उन ग्राहकों की लिस्ट है जिनसे उधारी लेनी है। बहीखाता बटन दबाकर लेज़र खोलें और WhatsApp रिमाइंडर भेजें।',
        badge: 'कदम 1 / 4'
      },
      {
        target: '#todoGeneralMasterBox, .todo-box-general',
        title: '⚡ 2. आज कॉल, रिमार्क व टारगेट/अचीवमेंट संशोधन',
        desc: 'आज के शेड्यूल्ड और पेंडिंग कॉल्स की सूची। कॉल बटन से रिमार्क फॉर्म खोलकर आप किसी भी साथी का Target व Achievement सीधे कम-ज्यादा या अपडेट कर सकते हैं।',
        audioText: 'कदम दो: आज किसको कॉल करना है और रिमार्क संशोधन। बीच के हरे बॉक्स से सीधे कॉल करें और रिमार्क फॉर्म में टारगेट व अचीवमेंट राशि को कभी भी घटा-बढ़ा या अपडेट करें।',
        badge: 'कदम 2 / 4'
      },
      {
        target: '#todoHistoryMasterBox, .todo-box-history',
        title: '📜 3. बातचीत रिमार्क पासबुक',
        desc: 'दिन भर जितनी भी कॉल्स और WhatsApp हुए, उनका समय और पूरा रिमार्क यहाँ पासबुक की तरह सुरक्षित रहता है।',
        audioText: 'कदम तीन: बातचीत रिमार्क पासबुक। नीचे नीले बॉक्स में आपकी दिन भर की बातचीत और कॉल्स का पूरा लेखा-जोखा समय के साथ सुरक्षित रहता है।',
        badge: 'कदम 3 / 4'
      },
      {
        target: '#myTeamQuickNavGrid, .smart-hub-nav-grid',
        title: '🚀 4. क्विक नेविगेशन ग्रिड',
        desc: 'यहाँ से 1-क्लिक में सरल किसान एंट्री, बहीखाता (उधारी-जमा), 1-टैप फॉलो-अप और AC रडार में जाएँ।',
        audioText: 'कदम चार: क्विक नेविगेशन ग्रिड। यहाँ से 1-क्लिक में माय टीम के किसी भी अन्य पेज पर जाएँ।',
        badge: 'कदम 4 / 4'
      }
    ],
    dairy: [
      {
        target: '#btnOpenMonthlyTargetModal, button[onclick*="openRadarTargetModal"]',
        title: '🎯 1. मासिक लक्ष्य व तारीख सीमा',
        desc: 'AC Radar - Target Meter में यहाँ से महीने का मुख्य लक्ष्य (Your Target), दैनिक कॉल्स, WhatsApp और बहीखाता वसूली का मास्टर लक्ष्य तय करें।',
        audioText: 'नमस्ते! AC रडार टारगेट मीटर में सबसे पहले मासिक लक्ष्य सेट करें बटन दबाकर महीने का मुख्य टर्नओवर लक्ष्य, कॉल्स संख्या और बहीखाता वसूली लक्ष्य तय करें।',
        badge: 'कदम 1 / 10'
      },
      {
        target: '#acRadarSpeedometerCard, #acRadarSpeedometerContainer svg, #acRadarSpeedometerContainer',
        title: '🏆 2. Your Target — असली प्राप्ति घड़ी',
        desc: 'यह आपकी मुख्य मंज़िल की घड़ी है — यह कुल प्राप्त अचीवमेंट, बाकी गैप और तीन ज़ोन (हरा 0–100%, नारंगी 101–120%, ब्लैक डायमंड 120%+) लाइव दिखाती है!',
        audioText: 'कदम दो: योर टारगेट असली प्राप्ति घड़ी। यह घड़ी आपके मुख्य लक्ष्य की ओर आपकी लाइव रफ्तार, बचे हुए गैप और तीन परफॉर्मेंस ज़ोन दिखाती है।',
        badge: 'कदम 2 / 10'
      },
      {
        target: '#acRadarTeamBalanceCard, #acRadarAllocationGrid',
        title: '⚡ 3. Team Target (300k = 0) व क्लिकेबल टीम सूची',
        desc: 'बीच में 0 आपका मुख्य लक्ष्य दिखाता है: बाएँ लाल (-) से टीम आवंटन की कमी और दाएँ हरा/ऑरेंज/ब्लैक (+) से टीम की अतिरिक्त चाल दिखती है। इस बॉक्स पर क्लिक करते ही नीचे हर सदस्य का नाम, टारगेट व अचीवमेंट खुल जाता है!',
        audioText: 'कदम तीन: टीम टारगेट बैलेंस घड़ी। बीच का शून्य आपका मुख्य लक्ष्य दिखाता है। बाईं ओर लाल निशान कम आवंटन और दाईं ओर हरा निशान आगे बढ़ती चाल बताता है। इस पर क्लिक करके हर सदस्य का नाम, टारगेट व अचीवमेंट नीचे देख सकते हैं।',
        badge: 'कदम 3 / 10'
      },
      {
        target: '#acRadarSubMetersGrid, #acRadarSpeedometerContainer',
        title: '📈 4. 5-बिंदु दैनिक व मासिक सब-मीटर',
        desc: 'सेल्स, टीम जॉइनिंग, आज की कॉल्स, आज के WhatsApp और बहीखाता वसूली — आपके काम के साथ यह पाँचों मीटर अपने आप आगे बढ़ते हैं!',
        audioText: 'कदम चार: पांच-बिंदु दैनिक व मासिक सब-मीटर। सेल्स, टीम जॉइनिंग, आज की कॉल्स, व्हाट्सएप और बहीखाता वसूली के पांच मीटर अपने आप अपडेट होते हैं।',
        badge: 'कदम 4 / 10'
      },
      {
        target: '#acAutoshipLoyaltySection, #autoshipTrackerCardsList',
        title: '🎁 5. Your Auto Shipping — 6-माह गिफ्ट ट्रैकर',
        desc: 'लगातार 5 महीने उत्पाद लेने वाले ग्राहकों की तालिका — 6वें महीने मुफ़्त गिफ्ट के लिए हर ग्राहक की स्थिति एक नज़र में देखें।',
        audioText: 'कदम पांच: योर ऑटो शिपिंग। यहाँ लगातार पांच महीने उत्पाद लेने वाले ग्राहकों की तालिका दिखती है ताकि छठवें महीने का मुफ्त उपहार समय पर मिले।',
        badge: 'कदम 5 / 10'
      },
      {
        target: '#calcRetailCard, #calcRetailTotalOut, #diaryGrowthProjectionBox',
        title: '💚 6. Retail Profit (Week 1 से 4 • Sat–Fri)',
        desc: 'यहाँ हर सप्ताह (शनिवार से शुक्रवार) का कंज्यूमर व ऑटो-शिपिंग सेल डालें या 📥 टारगेट भरें दबाएँ। + Week जोड़ें से 4 सप्ताह तक जोड़ें और हटायें ✕ से घटाएँ — हर सप्ताह का % स्लैब व Retail Profit खुद निकलेगा!',
        audioText: 'कदम छह: रिटेल प्रॉफिट कैलकुलेटर। यहाँ शनिवार से शुक्रवार के सप्ताह एक से चार तक की बिक्री डालें या प्लस वीक जोड़ें बटन दबाएँ। हर सप्ताह का प्रतिशत और रिटेल प्रॉफिट अपने आप निकल आता है।',
        badge: 'कदम 6 / 10'
      },
      {
        target: '#calcGenCard, #calcGenOut, #diaryGrowthProjectionBox',
        title: '💙 7. Generation Profit (स्वतः बिज़नेस स्लैब)',
        desc: 'अपना मासिक बिज़नेस टर्नओवर (₹) लिखते ही 0%, 3%, 4%, 5%, 6%, 7% या 8% स्लैब अपने आप चुनकर आपकी Generation आय तुरंत निकलती है!',
        audioText: 'कदम सात: जनरेशन प्रॉफिट। यहाँ अपना खुद का बिज़नेस टर्नओवर डालते ही लागू प्रतिशत स्लैब और जनरेशन कमाई अपने आप जुड़ जाती है।',
        badge: 'कदम 7 / 10'
      },
      {
        target: '#calcTeamCard, #calcPowerTeamInput, #diaryGrowthProjectionBox',
        title: '💜 8. PT व WT Team Commission (मैचिंग %)',
        desc: 'Working Team (WT) में आपका प्राप्त लक्ष्य अचीवमेंट खुद आता है। Power Team (PT) में बिज़नेस लिखें और 3%, 4% या 5% चुनें — दोनों टीम में कम वाली टीम के अनुसार दोनों साइड का टीम कमीशन तुरंत जुड़ जाएगा!',
        audioText: 'कदम आठ: पावर टीम पीटी और वर्किंग टीम डब्ल्यूटी कमीशन। वर्किंग टीम में आपका अचीवमेंट अपने आप आता है। पावर टीम का बिज़नेस डालें और तीन, चार या पांच प्रतिशत चुनें, कम वाली टीम के बराबर दोनों तरफ से कमीशन जुड़ जाएगा।',
        badge: 'कदम 8 / 10'
      },
      {
        target: '#cashflowForm, #cashflowHistoryList',
        title: '🧾 9. फील्ड खर्चा व अतिरिक्त आय का हिसाब',
        desc: 'पेट्रोल, बस किराया, भोजन या फील्ड के अन्य खर्च और अतिरिक्त रिटेल कमाई यहाँ दर्ज करें (गलत एंट्री को ✕ बटन से तुरंत हटाएँ)। यह खर्च आपकी कुल कमाई से स्वतः घटता है!',
        audioText: 'कदम नौ: फील्ड खर्चा और अतिरिक्त आय का हिसाब। यहाँ अपना दैनिक किराया, खाना या अन्य खर्च और अतिरिक्त कमाई दर्ज करें। किसी भी प्रविष्टि को क्रॉस बटन से तुरंत हटा सकते हैं।',
        badge: 'कदम 9 / 10'
      },
      {
        target: '#calcFinalCard, #calcFinalOut, #diaryGrowthProjectionBox',
        title: '🏆 10. Gross Income व YOUR FINAL INCOME',
        desc: 'यहाँ Retail + Generation + Team Commission का कुल Gross योग, उसमें से फील्ड खर्चा माइनस होकर आपकी वास्तविक शुद्ध कमाई (YOUR FINAL INCOME) साफ़ दिखाई देती है!',
        audioText: 'कदम दस: ग्रॉस इनकम और योर फाइनल टोटल इनकम। यहाँ रिटेल, जनरेशन और टीम कमीशन की कुल कमाई में से आपका खर्चा घटने के बाद आपकी असली शुद्ध कमाई दिखती है।',
        badge: 'कदम 10 / 10'
      }
    ]
  };

  let currentStepIdx = 0;
  let backdropEl = null;
  let spotlightFrame = null;
  let tourBoxEl = null;
  let isTourActive = false;
  let rafTrackId = null;
  let activeSteps = [];

  function injectTourStyles() {
    if (document.getElementById('myteam-tour-v21-style')) return;
    const style = document.createElement('style');
    style.id = 'myteam-tour-v21-style';
    style.textContent = `
      /* 1. DARK BLUR BACKDROP WITH PRECISE POLYGON CUTOUT HOLE */
      #myteam-tour-backdrop {
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
        bottom: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
        background: rgba(3, 7, 18, 0.88) !important;
        -webkit-backdrop-filter: blur(8px) !important;
        backdrop-filter: blur(8px) !important;
        z-index: 1000000 !important;
        cursor: pointer !important;
        transition: clip-path 0.15s ease-out !important;
      }

      /* 2. GLOWING SPOTLIGHT BORDER FRAME */
      #myteam-tour-spotlight-frame {
        position: fixed !important;
        background: transparent !important;
        border-radius: 14px !important;
        border: 2.5px solid #ffffff !important;
        box-shadow: 0 0 20px rgba(255, 255, 255, 0.95), 0 0 40px rgba(37, 99, 235, 0.6) !important;
        pointer-events: none !important;
        z-index: 1000002 !important;
        transition: all 0.12s ease-out !important;
        box-sizing: border-box !important;
        opacity: 0;
      }
      #myteam-tour-spotlight-frame.active {
        opacity: 1 !important;
      }
      #myteam-tour-spotlight-frame::after {
        content: '' !important;
        position: absolute !important;
        inset: -5px !important;
        border-radius: 18px !important;
        border: 2px solid rgba(255, 255, 255, 0.8) !important;
        animation: myTeamPulseRing 1.6s ease-out infinite !important;
        pointer-events: none !important;
      }
      @keyframes myTeamPulseRing {
        0% { transform: scale(0.96); opacity: 0.9; }
        100% { transform: scale(1.22); opacity: 0; }
      }

      /* 3. SHARP HIGH-CONTRAST STEP CARD */
      #myteam-tour-card {
        position: fixed !important;
        z-index: 1000005 !important;
        width: min(340px, calc(100vw - 32px)) !important;
        background: #ffffff !important;
        border-radius: 16px !important;
        padding: 16px !important;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(0,0,0,0.06) !important;
        font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
        color: #0f172a !important;
        box-sizing: border-box !important;
        transition: opacity 0.15s ease, transform 0.15s ease !important;
      }
      #myteam-tour-card * {
        box-sizing: border-box !important;
      }
      .m-tour-hdr {
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        margin-bottom: 8px !important;
      }
      .m-tour-badge {
        font-size: 0.78rem !important;
        font-weight: 900 !important;
        padding: 3px 10px !important;
        border-radius: 20px !important;
        background: #eff6ff !important;
        color: #1d4ed8 !important;
        border: 1px solid #bfdbfe !important;
      }
      .m-tour-close {
        background: none !important;
        border: none !important;
        color: #64748b !important;
        font-size: 1.25rem !important;
        cursor: pointer !important;
        padding: 2px 6px !important;
        line-height: 1 !important;
      }
      .m-tour-close:hover {
        color: #ef4444 !important;
      }
      .m-tour-title {
        font-size: 1.05rem !important;
        font-weight: 900 !important;
        color: #0f172a !important;
        margin: 0 0 6px 0 !important;
        line-height: 1.3 !important;
      }
      .m-tour-desc {
        font-size: 0.85rem !important;
        color: #334155 !important;
        line-height: 1.45 !important;
        margin: 0 0 14px 0 !important;
        font-weight: 600 !important;
      }
      .m-tour-actions {
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 8px !important;
      }
      .m-tour-btn-prev {
        background: #f1f5f9 !important;
        border: 1px solid #cbd5e1 !important;
        color: #334155 !important;
        padding: 7px 14px !important;
        border-radius: 8px !important;
        font-size: 0.82rem !important;
        font-weight: 800 !important;
        cursor: pointer !important;
      }
      .m-tour-btn-next {
        background: #0052cc !important;
        border: none !important;
        color: #ffffff !important;
        padding: 8px 18px !important;
        border-radius: 8px !important;
        font-size: 0.85rem !important;
        font-weight: 900 !important;
        cursor: pointer !important;
        box-shadow: 0 3px 10px rgba(0, 82, 204, 0.35) !important;
      }
      .m-tour-btn-next * {
        color: #ffffff !important;
      }
    `;
    document.head.appendChild(style);
  }

  function resolveTarget(selector) {
    if (!selector) return null;
    const parts = selector.split(',').map(s => s.trim());
    for (const part of parts) {
      const el = document.querySelector(part);
      if (el && el.offsetParent !== null) return el;
    }
    return document.querySelector(parts[0]) || null;
  }

  function updateSpotlightRAF(targetEl) {
    if (!isTourActive || !backdropEl || !spotlightFrame || !tourBoxEl) return;

    const winW = window.innerWidth;
    const winH = window.innerHeight;
    const pad = 6;
    const margin = 14;

    if (targetEl && targetEl !== document.body) {
      const r = targetEl.getBoundingClientRect();
      if (r && (r.width > 0 || r.height > 0)) {
        const holeL = Math.max(0, Math.round(r.left - pad));
        const holeT = Math.max(0, Math.round(r.top - pad));
        const holeR = Math.min(winW, Math.round(r.right + pad));
        const holeB = Math.min(winH, Math.round(r.bottom + pad));

        // 1. Physical Polygon Cutout in dark backdrop
        const clipPoly = `polygon(0px 0px, 0px ${winH}px, ${holeL}px ${winH}px, ${holeL}px ${holeT}px, ${holeR}px ${holeT}px, ${holeR}px ${holeB}px, ${holeL}px ${holeB}px, ${holeL}px ${winH}px, ${winW}px ${winH}px, ${winW}px 0px)`;
        backdropEl.style.clipPath = clipPoly;
        backdropEl.style.webkitClipPath = clipPoly;

        // 2. Spotlight frame
        spotlightFrame.style.width = `${Math.round(holeR - holeL)}px`;
        spotlightFrame.style.height = `${Math.round(holeB - holeT)}px`;
        spotlightFrame.style.left = `${Math.round(holeL)}px`;
        spotlightFrame.style.top = `${Math.round(holeT)}px`;
        spotlightFrame.classList.add('active');

        // 3. Tour card positioning: intelligent above or below placement
        const cardW = Math.min(340, winW - 28);
        tourBoxEl.style.width = `${cardW}px`;

        let cardLeft = Math.max(margin, Math.min(winW - cardW - margin, Math.round(holeL + ((holeR - holeL) / 2) - (cardW / 2))));
        let cardTop = 80;

        const cardH = tourBoxEl.offsetHeight || 180;

        if (holeB + cardH + 16 < winH) {
          // Place below target
          cardTop = holeB + 14;
        } else if (holeT - cardH - 14 > 10) {
          // Place above target
          cardTop = Math.max(10, holeT - cardH - 14);
        } else {
          // Target occupies middle of screen: place at top or bottom where there is more space
          if (holeT > (winH - holeB)) {
            cardTop = Math.max(10, holeT - cardH - 10);
          } else {
            cardTop = Math.min(winH - cardH - 10, holeB + 10);
          }
        }

        tourBoxEl.style.left = `${cardLeft}px`;
        tourBoxEl.style.top = `${cardTop}px`;
        return;
      }
    }

    // Fallback: full center screen modal if target not found
    backdropEl.style.clipPath = 'none';
    backdropEl.style.webkitClipPath = 'none';
    spotlightFrame.classList.remove('active');

    const cardW = Math.min(340, winW - 28);
    tourBoxEl.style.width = `${cardW}px`;
    tourBoxEl.style.left = `${Math.round((winW - cardW) / 2)}px`;
    tourBoxEl.style.top = `${Math.round(winH * 0.3)}px`;
  }

  function startRafLoop(targetEl) {
    if (rafTrackId) cancelAnimationFrame(rafTrackId);
    function tick() {
      if (!isTourActive) return;
      updateSpotlightRAF(targetEl);
      rafTrackId = requestAnimationFrame(tick);
    }
    rafTrackId = requestAnimationFrame(tick);
  }

  function speakTourStep(step) {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const textToSpeak = step.audioText || `${step.title}। ${step.desc}`;
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.lang = 'hi-IN';
      utterance.rate = 0.95;
      const voices = window.speechSynthesis.getVoices() || [];
      const hiVoice = voices.find(v => v.lang && (v.lang.includes('hi') || v.lang.includes('HI')));
      if (hiVoice) utterance.voice = hiVoice;
      window.speechSynthesis.speak(utterance);
    } catch (_) {}
  }

  function renderCurrentStep() {
    if (!isTourActive || currentStepIdx >= activeSteps.length) {
      endTour();
      return;
    }

    const step = activeSteps[currentStepIdx];
    const targetEl = resolveTarget(step.target);

    // Smoothly scroll target into center view
    if (targetEl && targetEl !== document.body) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    // Render Tour Card Contents
    const isFirst = (currentStepIdx === 0);
    const isLast = (currentStepIdx === activeSteps.length - 1);

    tourBoxEl.innerHTML = `
      <div class="m-tour-hdr">
        <span class="m-tour-badge">${step.badge || `कदम ${currentStepIdx + 1} / ${activeSteps.length}`}</span>
        <div style="display:flex; align-items:center; gap:6px;">
          <button type="button" class="m-tour-audio-btn" onclick="window.speakMyTeamTourCurrent()" title="ऑडियो दोबारा सुनें" style="background:#eff6ff; border:1px solid #bfdbfe; color:#1d4ed8; border-radius:50%; width:28px; height:28px; cursor:pointer; font-size:0.85rem; display:inline-flex; align-items:center; justify-content:center; padding:0; line-height:1;">🔊</button>
          <button class="m-tour-close" onclick="window.closeMyTeamTour()" title="टूर बंद करें">&times;</button>
        </div>
      </div>
      <div class="m-tour-title">${step.title}</div>
      <div class="m-tour-desc">${step.desc}</div>
      <div class="m-tour-actions">
        ${!isFirst ? '<button class="m-tour-btn-prev" onclick="window.prevMyTeamTourStep()">← पीछे</button>' : '<div></div>'}
        <button class="m-tour-btn-next" onclick="window.nextMyTeamTourStep()">${isLast ? '✓ समझ गया, शुरू करें' : 'आगे बढ़ें →'}</button>
      </div>
    `;

    // Speak audio for current step in Hindi
    speakTourStep(step);

    // Start RAF glued tracking
    startRafLoop(targetEl);
  }

  function startTour(forceRestart) {
    injectTourStyles();

    const pageType = getPageType();
    activeSteps = tourConfigs[pageType] || tourConfigs.entry;

    if (!forceRestart && localStorage.getItem(TOUR_STORAGE_KEY + '_' + pageType) === 'done') {
      return;
    }

    currentStepIdx = 0;
    isTourActive = true;

    if (!backdropEl) {
      backdropEl = document.createElement('div');
      backdropEl.id = 'myteam-tour-backdrop';
      backdropEl.onclick = function (e) {
        if (e.target === backdropEl) {
          window.nextMyTeamTourStep();
        }
      };
      document.body.appendChild(backdropEl);
    }

    if (!spotlightFrame) {
      spotlightFrame = document.createElement('div');
      spotlightFrame.id = 'myteam-tour-spotlight-frame';
      document.body.appendChild(spotlightFrame);
    }

    if (!tourBoxEl) {
      tourBoxEl = document.createElement('div');
      tourBoxEl.id = 'myteam-tour-card';
      document.body.appendChild(tourBoxEl);
    }

    backdropEl.style.display = 'block';
    spotlightFrame.style.display = 'block';
    tourBoxEl.style.display = 'block';

    renderCurrentStep();
  }

  function nextStep() {
    if (currentStepIdx < activeSteps.length - 1) {
      currentStepIdx++;
      renderCurrentStep();
    } else {
      endTour();
    }
  }

  function prevStep() {
    if (currentStepIdx > 0) {
      currentStepIdx--;
      renderCurrentStep();
    }
  }

  function endTour() {
    isTourActive = false;
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    if (rafTrackId) cancelAnimationFrame(rafTrackId);

    if (backdropEl) backdropEl.style.display = 'none';
    if (spotlightFrame) spotlightFrame.style.display = 'none';
    if (tourBoxEl) tourBoxEl.style.display = 'none';

    const pageType = getPageType();
    try {
      localStorage.setItem(TOUR_STORAGE_KEY + '_' + pageType, 'done');
    } catch (e) { }
  }

  // Public API
  window.startMyTeamTour = startTour;
  window.nextMyTeamTourStep = nextStep;
  window.prevMyTeamTourStep = prevStep;
  window.closeMyTeamTour = endTour;
  window.speakMyTeamTourCurrent = function () {
    if (activeSteps && activeSteps[currentStepIdx]) {
      speakTourStep(activeSteps[currentStepIdx]);
    }
  };

  // Auto-run on first visit after page load
  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      startTour(false);
    }, 1200);
  });
})();
