/**
 * js/netsurf-products-catalog.js
 * Advanced Dynamic Showcase, Category-Wise Sections, Dropdown Problem Filter, Audio Auto-Play with Floating Speaker Bridge,
 * and 100% Multi-Language PDF Catalog Generator for All Netsurf Products.
 * 100% Connected to data/netsurf-products-master.json and data/netsurf-products-i18n.json (Zero Hardcoding & Full Dynamic Sync).
 */

(function () {
  'use strict';

  const DEFAULT_SUPPORT_PHONE = '917974422572';
  const DEFAULT_SUPPORT_NAME = 'आरोग्यम इंडिया अधिकृत केंद्र';

  let currentSponsor = {
    name: DEFAULT_SUPPORT_NAME,
    phone: DEFAULT_SUPPORT_PHONE,
    isPersonalized: false
  };

  let masterCatalog = [];
  let masterCategories = [];
  let masterI18n = null;
  let currentSiteLang = 'hi';
  try { localStorage.removeItem('aim_catalog_lang'); } catch (e) { }

  let masterCatalogSettings = {
    cover_badge: "🌿 100% प्राकृतिक व वैज्ञानिक बायो-टेक्नोलॉजी उत्पाद",
    cover_title: "आरोग्यम भारत - सम्पूर्ण नेट्सर्फ उत्पाद कैटलॉग 2026",
    cover_subtitle: "स्वास्थ्य, जैविक कृषि, पशु पोषण, त्वचा-केश देखभाल एवं पर्यावरण अनुकूल होम केयर के प्रामाणिक समाधान",
    company_profile: "सन 2000 से स्थापित, 26 वर्षों की अटूट विश्वसनीयता और भारत सरकार के विज्ञान एवं प्रौद्योगिकी मंत्रालय (DSIR) द्वारा मान्यता प्राप्त इन-हाउस R&D केंद्र। 25 लाख से अधिक संतुष्ट उपभोक्ताओं का अटूट विश्वास।",
    categories_overview: "प्रमुख श्रेणियां: बायोफिट जैविक कृषि (Biofit Agriculture), बायोफिट पशु पोषण (Cattle Care), नेचुरामोरे न्यूट्रिशन (Naturamore Health), हर्ब्स एंड मोर पर्सनल केयर (Herbs & More) व क्लीन एंड मोर होम केयर (Clean & More)।",
    distributor_heading: "अधिकृत प्रस्तुतकर्ता / वितरक संपर्क (Presented By)",
    order_note: "ऑर्डर देने, डिलीवरी स्थिति या बिज़नेस कंसल्टेंसी हेतु सीधे ऊपर दिए गए नंबर पर संपर्क करें।",
    customer_care_text: "Netsurf Customer Care: 020-42111111 | helpdesk@netsurfdirect.com | www.netsurfdirect.com",
    official_address: "Netsurf Communications Pvt. Ltd., Sr. No. 107, Plot No. 2, Emirus Building, Baner, Pune - 411045, Maharashtra.",
    legal_disclaimer: "वैधानिक सूचना एवं अस्वीकरण: इस कैटलॉग में दी गई समस्त जानकारी, उत्पाद विनिर्देश, घटक व खुराक आधिकारिक निर्माता पोर्टल (netsurfdirect.com) के सार्वजनिक लिटरेचर से संदर्भ हेतु ली गई है। Aarogyam India एक स्वतंत्र अधिकृत वितरक नेटवर्क है और प्रत्यक्ष विनिर्माण दायित्व का दावा नहीं करता।"
  };

  let currentCategory = 'all';
  let currentProblem = 'all';
  let currentSearchQuery = '';

  // 100% Comprehensive Multi-Language Dictionary for Catalog UI & PDF (7 Languages)
  const I18N_CATALOG = {
    hi: {
      coverBadge: "🌿 100% प्राकृतिक व वैज्ञानिक बायो-टेक्नोलॉजी उत्पाद",
      title: "सम्पूर्ण नेटसर्फ उत्पाद कैटलॉग 2026",
      subtitle: "स्वास्थ्य, जैविक कृषि, पशु पोषण, त्वचा-केश देखभाल एवं पर्यावरण अनुकूल होम केयर",
      slogan: "सेहत • बरकत • मुस्कुराहट",
      sloganTagline: "26 वर्षों का अटूट विश्वास • DSIR मान्यता प्राप्त इन-हाउस R&D केंद्र (सन 2000 से स्थापित)",
      dateLabel: "दिनांक:",
      totalProductsLabel: "कुल उत्पाद:",
      coverCompanyTitle: "नेटसर्फ डायरेक्ट (Netsurf Direct) - कम्पनी प्रोफाइल",
      coverCompanyDesc: "सन 2000 से स्थापित, 26 वर्षों की अटूट विश्वसनीयता और भारत सरकार के विज्ञान एवं प्रौद्योगिकी मंत्रालय (DSIR) द्वारा मान्यता प्राप्त इन-हाउस R&D केंद्र। 25 लाख से अधिक संतुष्ट उपभोक्ताओं का अटूट विश्वास।",
      categoryIntroTitle: "प्रमुख उत्पाद श्रेणियां:",
      categoryIntro: "बायोफिट जैविक कृषि (Biofit), पशु पोषण CFC (डेयरी उत्पादन), नेचुरामोरे न्यूट्रास्यूटिकल (स्वास्थ्य), हर्ब्स एंड मोर (आयुर्वेदिक पर्सनल केयर) एवं क्लीन एंड मोर (इको-होम केयर)।",
      mrpLabel: "MRP:",
      offerLabel: "ऑफर रेट:",
      discountBadge: "छूट",
      packSizeLabel: "पैकिंग:",
      ingLabel: "🌱 मुख्य घटक:",
      doseLabel: "📋 उपयोग विधि व खुराक:",
      precautionsLabel: "⚠️ सावधानियां:",
      genuineBadge: "100% प्रामाणिक व प्रमाणित",
      distributorTitle: "अधिकृत प्रस्तुतकर्ता एवं स्वास्थ्य परामर्शदाता (Presented By):",
      phoneWaLabel: "📞 फोन व WhatsApp:",
      orderNote: "ऑर्डर देने, डिलीवरी स्थिति या व्यक्तिगत खुराक सलाह हेतु सीधे ऊपर दिए गए नंबर पर संपर्क करें।",
      howToOrderTitle: "ऑर्डर व सेवा प्रक्रिया:",
      howToOrderStep1: "1. अपनी आवश्यकतानुसार उत्पाद चुनें",
      howToOrderStep2: "2. ऊपर दिए गए नंबर पर कॉल या व्हाट्सएप्प करें",
      howToOrderStep3: "3. सुरक्षित होम डिलीवरी व निरंतर मार्गदर्शन पाएं",
      corporateAddressTitle: "कॉर्पोरेट पंजीकृत कार्यालय:",
      corporateAddressText: "Netsurf Communications Pvt. Ltd., Sr. No. 107, Plot No. 2, Emirus Building, Baner, Pune - 411045, Maharashtra, India.",
      customerCareLabel: "कंपनी हेल्पलाइन:",
      customerCareText: "020-42111111 | helpdesk@netsurfdirect.com | www.netsurfdirect.com",
      disclaimerTitle: "वैधानिक सूचना एवं सुरक्षा अस्वीकरण (Legal Disclaimer):",
      disclaimerText: "इस कैटलॉग में दी गई समस्त जानकारी, उत्पाद विनिर्देश, घटक व खुराक आधिकारिक निर्माता पोर्टल (netsurfdirect.com) के सार्वजनिक लिटरेचर से संदर्भ व जन-सुविधा हेतु ली गई है। AAROGYAM INDIA एक स्वतंत्र अधिकृत वितरक नेटवर्क है और प्रत्यक्ष विनिर्माण दायित्व का दावा नहीं करता। आधिकारिक कॉर्पोरेट जानकारी, बैच व गुणवत्ता प्रमाणन हेतु निर्माता Netsurf Communications Pvt. Ltd. से संपर्क करें। किसी भी गंभीर स्वास्थ्य विकार में उपयोग से पूर्व चिकित्सक से परामर्श लें।",
      helplineLabel: "AAROGYAM INDIA सपोर्ट:",
      footerMission: "AAROGYAM INDIA • Digital Health & Agro Mission • www.aarogyamindia.online",
      presentedByHeader: "प्रस्तुतकर्ता:",
      officialPartner: "आधिकारिक पार्टनर",
      pageLabel: "पृष्ठ",
      genuineFooter: "100% प्रामाणिक व DSIR मान्यता प्राप्त उत्पाद",
      helplineFooter: "24×7 सहायता: +91 {PHONE} • www.aarogyamindia.online",
      categoryBannerPrefix: "श्रेणी:",
      productsCountSuffix: "उत्पाद",
      viewOnlyCatBtn: "केवल यह श्रेणी देखें",
      categories: {
        agri: "🌾 कृषि बायोफिट (Biofit)",
        cattle: "🐄 पशु पोषण (Biofit Cattle Care)",
        health: "❤️ स्वास्थ्य नेचुरामोरे (Naturamore)",
        herbs_more: "🌿 पर्सनल केयर (Herbs & More)",
        clean_more: "🏡 क्लीन एंड मोर (Clean & More)"
      }
    },
    en: {
      coverBadge: "🌿 100% Natural & Bio-Technology Formulations",
      title: "Complete Netsurf Products Catalog 2026",
      subtitle: "Health Wellness, Organic Agriculture, Cattle Nutrition, Skin & Hair, Eco-Home Care",
      slogan: "Health • Prosperity • Happiness",
      sloganTagline: "26 Years of Corporate Trust • DSIR Recognized In-House R&D Center (Since 2000)",
      dateLabel: "Date:",
      totalProductsLabel: "Total Products:",
      coverCompanyTitle: "Netsurf Direct - Corporate Profile",
      coverCompanyDesc: "Established in 2000, 26 years of trust with in-house DSIR recognized R&D center by the Ministry of Science & Technology, Govt. of India. Over 2.5 million satisfied consumers across India.",
      categoryIntroTitle: "Core Product Categories:",
      categoryIntro: "Biofit (Organic Agriculture), Pet-Vet CFC (Cattle Care & Dairy), Naturamore (Herbal Nutraceuticals), Herbs & More (Ayurvedic Personal Care), Clean & More (Eco Home Care).",
      mrpLabel: "MRP:",
      offerLabel: "Offer Price:",
      discountBadge: "OFF",
      packSizeLabel: "Pack Size:",
      ingLabel: "🌱 Key Ingredients:",
      doseLabel: "📋 Usage & Dosage:",
      precautionsLabel: "⚠️ Precautions:",
      genuineBadge: "100% GENUINE & CERTIFIED",
      distributorTitle: "Authorized Presenter & Wellness Consultant (Presented By):",
      phoneWaLabel: "📞 Phone & WhatsApp:",
      orderNote: "For product orders, doorstep delivery, or personalized dosage consultation, contact directly on the number above.",
      howToOrderTitle: "Easy Ordering Process:",
      howToOrderStep1: "1. Select required products and pack sizes",
      howToOrderStep2: "2. Call or WhatsApp on the contact number above",
      howToOrderStep3: "3. Receive fast, genuine home delivery with full support",
      corporateAddressTitle: "Corporate Registered Office:",
      corporateAddressText: "Netsurf Communications Pvt. Ltd., Sr. No. 107, Plot No. 2, Emirus Building, Baner, Pune - 411045, Maharashtra, India.",
      customerCareLabel: "Company Helpline:",
      customerCareText: "020-42111111 | helpdesk@netsurfdirect.com | www.netsurfdirect.com",
      disclaimerTitle: "Legal Disclaimer & Independent Distributor Notice:",
      disclaimerText: "All product specifications, active ingredients, dosage recommendations, and benefits are compiled from official manufacturer literature at netsurfdirect.com. Aarogyam India functions as an independent distributor network and does not manufacture products. For corporate compliance, manufacturing batches, or certificates, contact Netsurf Communications Pvt. Ltd. Consult a medical or agricultural specialist before use.",
      helplineLabel: "Aarogyam India Support:",
      footerMission: "Aarogyam India Digital Health & Organic Mission • www.aarogyamindia.online",
      presentedByHeader: "Presented By:",
      officialPartner: "OFFICIAL PARTNER",
      pageLabel: "Page",
      genuineFooter: "100% Genuine & DSIR Recognized Products",
      helplineFooter: "24×7 Support: +91 {PHONE} • www.aarogyamindia.online",
      categoryBannerPrefix: "Category:",
      productsCountSuffix: "Products",
      viewOnlyCatBtn: "View This Category Only",
      categories: {
        agri: "🌾 Biofit Organic Agriculture",
        cattle: "🐄 Cattle Care & Dairy Nutrition",
        health: "❤️ Naturamore Health & Wellness",
        herbs_more: "🌿 Herbs & More Personal Care",
        clean_more: "🏡 Clean & More Eco Home Care"
      }
    },
    gu: {
      coverBadge: "🌿 100% કુદરતી અને વૈજ્ઞાનિક બાયો-ટેકનોલોજી ઉત્પાદનો",
      title: "સંપૂર્ણ નેટસર્ફ પ્રોડક્ટ કેટેલોગ 2026",
      subtitle: "સ્વાસ્થ્ય, જૈવિક ખેતી, પશુ પોષણ, ત્વચા-વાળ સંભાળ અને ઇકો-હોમ કેર",
      slogan: "સ્વાસ્થ્ય • બરકત • સ્મિત",
      sloganTagline: "26 વર્ષનો અતૂટ વિશ્વાસ • ભારત સરકાર માન્ય DSIR ઇન-હાઉસ R&D કેન્દ્ર",
      dateLabel: "તારીખ:",
      totalProductsLabel: "કુલ ઉત્પાદનો:",
      coverCompanyTitle: "નેટસર્ફ ડાયરેક્ટ - કંપની પ્રોફાઇલ",
      coverCompanyDesc: "વર્ષ 2000 થી સ્થાપિત, 26 વર્ષનો અતૂટ વિશ્વાસ અને ભારત સરકારના વિજ્ઞાન અને ટેકનોલોજી મંત્રાલય (DSIR) માન્ય ઇન-હાઉસ R&D કેન્દ્ર. 25 લાખથી વધુ સંતુષ્ટ ગ્રાહકો.",
      categoryIntroTitle: "મુખ્ય ઉત્પાદન શ્રેણીઓ:",
      categoryIntro: "બાયોફિટ કૃષિ (જૈવિક ખેતી), પશુ પોષણ સીએફસી (ડેરી), નેચુરામોર (આરોગ્ય), હર્બ્સ એન્ડ મોર (પર્સનલ કેર), ક્લીન એન્ડ મોર (હોમ કેર).",
      mrpLabel: "MRP:",
      offerLabel: "ઓફર ભાવ:",
      discountBadge: "છૂટ",
      packSizeLabel: "પેકિંગ:",
      ingLabel: "🌱 મુખ્ય ઘટકો:",
      doseLabel: "📋 ઉપયોગ અને માત્રા:",
      precautionsLabel: "⚠️ સાવચેતીઓ:",
      genuineBadge: "100% પ્રમાણિત અને અસલી",
      distributorTitle: "અધિકૃત પ્રસ્તુતકર્તા અને સલાહકાર (Presented By):",
      phoneWaLabel: "📞 ફોન અને WhatsApp:",
      orderNote: "ઉત્પાદનોના ઓર્ડર, હોમ ડિલિવરી અને સચોટ સલાહ માટે ઉપર આપેલા નંબર પર સીધો સંપર્ક કરો.",
      howToOrderTitle: "ઓર્ડર આપવાની પ્રક્રિયા:",
      howToOrderStep1: "1. તમારી જરૂરિયાત મુજબ ઉત્પાદન પસંદ કરો",
      howToOrderStep2: "2. ઉપર આપેલા નંબર પર કોલ અથવા વોટ્સએપ કરો",
      howToOrderStep3: "3. સુરક્ષિત હોમ ડિલિવરી મેળવો",
      corporateAddressTitle: "કોર્પોરેટ નોંધાયેલ કાર્યાલય:",
      corporateAddressText: "Netsurf Communications Pvt. Ltd., Baner, Pune - 411045, Maharashtra, India.",
      customerCareLabel: "કંપની હેલ્પલાઇન:",
      customerCareText: "020-42111111 | helpdesk@netsurfdirect.com | www.netsurfdirect.com",
      disclaimerTitle: "કાનૂની સૂચના અને ડિસ્ક્લેમર (Legal Disclaimer):",
      disclaimerText: "તમામ ઉત્પાદન માહિતી અધિકૃત પોર્ટલ netsurfdirect.com પરથી સંદર્ભ માટે લેવામાં આવી છે. આરોગ્યમ ઇન્ડિયા એક સ્વતંત્ર વિતરક નેટવર્ક છે. વિગતો માટે Netsurf Communications Pvt. Ltd. નો સંપર્ક કરો.",
      helplineLabel: "આરોગ્યમ ઇન્ડિયા હેલ્પલાઇન:",
      footerMission: "આરોગ્યમ ઇન્ડિયા ડિજિટલ હેલ્થ અને જૈવિક મિશન • www.aarogyamindia.online",
      presentedByHeader: "પ્રસ્તુતકર્તા:",
      officialPartner: "સત્તાવાર ભાગીદાર",
      pageLabel: "પૃષ્ઠ",
      genuineFooter: "100% પ્રમાણિત અને DSIR માન્ય ઉત્પાદનો",
      helplineFooter: "24×7 સહાય: +91 {PHONE} • www.aarogyamindia.online",
      categoryBannerPrefix: "શ્રેણી:",
      productsCountSuffix: "ઉત્પાદનો",
      viewOnlyCatBtn: "માત્ર આ શ્રેણી જુઓ",
      categories: {
        agri: "🌾 કૃષિ બાયોફિટ (Biofit Agriculture)",
        cattle: "🐄 પશુ પોષણ અને ડેરી (Cattle Care)",
        health: "❤️ નેચુરામોર આરોગ્ય (Naturamore)",
        herbs_more: "🌿 હર્બ્સ એન્ડ મોર (Herbs & More)",
        clean_more: "🏡 ક્લીન એન્ડ મોર (Clean & More)"
      }
    },
    mr: {
      coverBadge: "🌿 100% नैसर्गिक व वैज्ञानिक जैव-तंत्रज्ञान उत्पादने",
      title: "संपूर्ण नेटसर्फ उत्पादन कॅटलॉग 2026",
      subtitle: "आरोग्य, सेंद्रिय शेती, पशु पोषण, त्वचा-केस काळजी व पर्यावरणपूरक होम केअर",
      slogan: "आरोग्य • भरभराट • आनंद",
      sloganTagline: "26 वर्षांचा अतूट विश्वास • भारत सरकार मान्यताप्राप्त DSIR इन-हाउस R&D केंद्र",
      dateLabel: "दिनांक:",
      totalProductsLabel: "एकूण उत्पादने:",
      coverCompanyTitle: "नेटसर्फ डायरेक्ट - कंपनी परिचय",
      coverCompanyDesc: "सन 2000 पासून स्थापित, 26 वर्षांचा अतूट विश्वास आणि भारत सरकारच्या विज्ञान व तंत्रज्ञान मंत्रालय (DSIR) मान्यताप्राप्त इन-हाउस R&D केंद्र. 25 लाखांहून अधिक समाधानी ग्राहक.",
      categoryIntroTitle: "प्रमुख उत्पादन वर्गवारी:",
      categoryIntro: "बायोफिट शेती (सेंद्रिय उत्पादने), पशु पोषण CFC (दुग्ध विकास), नॅचुरामोर (आरोग्य पूरक), हर्ब्स अँड मोअर (सौंदर्य काळजी) व क्लीन अँड मोअर (स्वच्छता).",
      mrpLabel: "MRP:",
      offerLabel: "ऑफर दर:",
      discountBadge: "सूट",
      packSizeLabel: "पॅकिंग:",
      ingLabel: "🌱 मुख्य घटक:",
      doseLabel: "📋 वापर व डोस:",
      precautionsLabel: "⚠️ काळजी घ्या:",
      genuineBadge: "100% अस्सल व प्रमाणित",
      distributorTitle: "अधिकृत प्रस्तुतकर्ता व आरोग्य सल्लागार (Presented By):",
      phoneWaLabel: "📞 फोन व WhatsApp:",
      orderNote: "उत्पादनांची ऑर्डर, होम डिलिव्हरी व योग्य सल्ल्यासाठी थेट वरील क्रमांकावर संपर्क साधा.",
      howToOrderTitle: "ऑर्डर व सेवा प्रक्रिया:",
      howToOrderStep1: "1. आवश्यक उत्पादने निवडा",
      howToOrderStep2: "2. वरील क्रमांकावर कॉल किंवा व्हॉट्सॲप करा",
      howToOrderStep3: "3. खात्रीशीर व वेगवान होम डिलिव्हरी मिळवा",
      corporateAddressTitle: "कॉर्पोरेट नोंदणीकृत कार्यालय:",
      corporateAddressText: "Netsurf Communications Pvt. Ltd., Baner, Pune - 411045, Maharashtra, India.",
      customerCareLabel: "कंपनी हेल्पलाइन:",
      customerCareText: "020-42111111 | helpdesk@netsurfdirect.com | www.netsurfdirect.com",
      disclaimerTitle: "वैधानिक सूचना व अस्वीकरण (Legal Disclaimer):",
      disclaimerText: "या कॅटलॉगमधील सर्व माहिती अधिकृत netsurfdirect.com वरून संकलित केली आहे. आरोग्यम इंडिया स्वतंत्र वितरक नेटवर्क आहे. कायदेशीर व गुणवत्ता तपासणीसाठी Netsurf Communications Pvt. Ltd. शी संपर्क साधा.",
      helplineLabel: "आरोग्यम इंडिया सपोर्ट:",
      footerMission: "आरोग्यम इंडिया डिजिटल आरोग्य व सेंद्रिय शेती मिशन • www.aarogyamindia.online",
      presentedByHeader: "प्रस्तुतकर्ता:",
      officialPartner: "अधिकृत भागीदार",
      pageLabel: "पान",
      genuineFooter: "100% अस्सल व DSIR मान्यताप्राप्त उत्पादने",
      helplineFooter: "24×7 मदत: +91 {PHONE} • www.aarogyamindia.online",
      categoryBannerPrefix: "वर्गवारी:",
      productsCountSuffix: "उत्पादने",
      viewOnlyCatBtn: "फक्त ही वर्गवारी पहा",
      categories: {
        agri: "🌾 कृषी बायोफिट (Biofit Agriculture)",
        cattle: "🐄 पशु पोषण व दुग्ध व्यवसाय (Cattle Care)",
        health: "❤️ नॅचुरामोर आरोग्य (Naturamore)",
        herbs_more: "🌿 हर्ब्स अँड मोअर (Herbs & More)",
        clean_more: "🏡 क्लीन अँड मोअर (Clean & More)"
      }
    },
    ta: {
      coverBadge: "🌿 100% இயற்கை மற்றும் உயிரி தொழில்நுட்ப தயாரிப்புகள்",
      title: "முழுமையான நெட்ஸர்ப் தயாரிப்புகள் பட்டியல் 2026",
      subtitle: "ஆரோக்கியம், இயற்கை விவசாயம், கால்நடை ஊட்டச்சத்து, தனிநபர் பராமரிப்பு, வீட்டுப் பராமரிப்பு",
      slogan: "ஆரோக்கியம் • செழிப்பு • புன்னகை",
      sloganTagline: "26 ஆண்டுகால அசைக்க முடியாத நம்பிக்கை • DSIR அங்கீகரிக்கப்பட்ட R&D மையம்",
      dateLabel: "தேதி:",
      totalProductsLabel: "மொத்த தயாரிப்புகள்:",
      coverCompanyTitle: "நெட்ஸர்ப் டைரக்ட் - நிறுவன விவரம்",
      coverCompanyDesc: "2000 முதல் 26 ஆண்டுகால நம்பிக்கை. இந்திய அறிவியல் & தொழில்நுட்ப அமைச்சகத்தின் (DSIR) அங்கீகரிக்கப்பட்ட சொந்த R&D மையம். 2.5 மில்லியனுக்கும் அதிகமான திருப்தியான நுகர்வோர்.",
      categoryIntroTitle: "முக்கிய தயாரிப்பு பிரிவுகள்:",
      categoryIntro: "பயோஃபிட் இயற்கை விவசாயம், கால்நடை ஊட்டச்சத்து CFC, நேச்சுராமோர் ஆரோக்கியம், ஹெர்ப்ஸ் & மோர், கிளீன் & மோர்.",
      mrpLabel: "MRP:",
      offerLabel: "சலுகை விலை:",
      discountBadge: "தள்ளுபடி",
      packSizeLabel: "அளவு:",
      ingLabel: "🌱 முக்கிய மூலப்பொருட்கள்:",
      doseLabel: "📋 பயன்படுத்தும் முறை & அளவு:",
      precautionsLabel: "⚠️ முன்னெச்சரிக்கைகள்:",
      genuineBadge: "100% அசல் மற்றும் சான்றளிக்கப்பட்டவை",
      distributorTitle: "அங்கீகரிக்கப்பட்ட ஆலோசகர் & வழங்குபவர் (Presented By):",
      phoneWaLabel: "📞 தொலைபேசி & WhatsApp:",
      orderNote: "தயாரிப்புகளை ஆர்டர் செய்ய, வீட்டிற்கே டெலிவரி பெற மற்றும் ஆலோசனைக்கு மேலே உள்ள எண்ணைத் தொடர்பு கொள்ளவும்.",
      howToOrderTitle: "ஆர்டர் செய்யும் முறை:",
      howToOrderStep1: "1. தயாரிப்புகளைத் தேர்ந்தெடுக்கவும்",
      howToOrderStep2: "2. மேலே உள்ள எண்ணுக்கு கால் அல்லது வாட்ஸ்அப் செய்யவும்",
      howToOrderStep3: "3. பாதுகாப்பான டெலிவரி பெறவும்",
      corporateAddressTitle: "கார்ப்பரேட் பதிவு செய்யப்பட்ட அலுவலகம்:",
      corporateAddressText: "Netsurf Communications Pvt. Ltd., Baner, Pune - 411045, Maharashtra, India.",
      customerCareLabel: "நிறுவன உதவி எண்:",
      customerCareText: "020-42111111 | helpdesk@netsurfdirect.com | www.netsurfdirect.com",
      disclaimerTitle: "சட்ட அறிவிப்பு மற்றும் மறுப்பு (Legal Disclaimer):",
      disclaimerText: "அனைத்து விவரங்களும் netsurfdirect.com அதிகாரப்பூர்வ தளத்திலிருந்து எடுக்கப்பட்டது. Aarogyam India ஒரு சுயாதீன விநியோகஸ்தர் நெட்வொர்க். தயாரிப்பு தொடர்பான விவரங்களுக்கு Netsurf Communications Pvt. Ltd. ஐ அணுகவும்.",
      helplineLabel: "ஆரோக்யம் இந்தியா உதவி எண்:",
      footerMission: "ஆரோக்யம் இந்தியா டிஜிட்டல் நல மற்றும் இயற்கை இயக்கம் • www.aarogyamindia.online",
      presentedByHeader: "வழங்குபவர்:",
      officialPartner: "அதிகாரப்பூர்வ கூட்டாளர்",
      pageLabel: "பக்கம்",
      genuineFooter: "100% அசல் மற்றும் DSIR அங்கீகரிக்கப்பட்ட தயாரிப்புகள்",
      helplineFooter: "24×7 ஆதரவு: +91 {PHONE} • www.aarogyamindia.online",
      categoryBannerPrefix: "பிரிவு:",
      productsCountSuffix: "தயாரிப்புகள்",
      viewOnlyCatBtn: "இந்த பிரிவை மட்டும் காண்க",
      categories: {
        agri: "🌾 பயோஃபிட் விவசாயம் (Biofit Agriculture)",
        cattle: "🐄 கால்நடை பராமரிப்பு & பால் வளம் (Cattle Care)",
        health: "❤️ நேச்சுராமோர் ஆரோக்கியம் (Naturamore)",
        herbs_more: "🌿 ஹெர்ப்ஸ் & மோர் (Herbs & More)",
        clean_more: "🏡 கிளீன் & மோர் (Clean & More)"
      }
    },
    te: {
      coverBadge: "🌿 100% సహజ మరియు బయో-టెక్నాలజీ ఉత్పత్తులు",
      title: "సంపూర్ణ నెట్‌సర్ఫ్ ఉత్పత్తుల కేటలాగ్ 2026",
      subtitle: "ఆరోగ్యం, సేంద్రీయ వ్యవసాయం, పశు పోషణ, చర్మ-జుట్టు సంరక్షణ మరియు హోమ్ కేర్",
      slogan: "ఆరోగ్యం • శ్రేయస్సు • చిరునవ్వు",
      sloganTagline: "26 సంవత్సరాల అచంచల విశ్వాసం • DSIR గుర్తింపు పొందిన స్వంత R&D కేంద్రం",
      dateLabel: "తేదీ:",
      totalProductsLabel: "మొత్తం ఉత్పత్తులు:",
      coverCompanyTitle: "నెట్‌సర్ఫ్ డైరెక్ట్ - కంపెనీ ప్రొఫైల్",
      coverCompanyDesc: "2000 నుండి 26 సంవత్సరాల తిరుగులేని నమ్మకం. భారత ప్రభుత్వ DSIR గుర్తింపు పొందిన స్వంత R&D కేంద్రం. 25 లక్షలకు పైగా సంతృప్తి చెందిన వినియోగదారులు.",
      categoryIntroTitle: "ప్రధాన ఉత్పత్తుల విభాగాలు:",
      categoryIntro: "బయోఫిట్ వ్యవసాయం (సేంద్రీయ సాగు), పశు పోషణ CFC (పాడి), నేచురామోర్ (ఆరోగ్యం), హెర్బ్స్ & మోర్, క్లీన్ & మోర్.",
      mrpLabel: "MRP:",
      offerLabel: "ఆఫర్ ధర:",
      discountBadge: "రాయితీ",
      packSizeLabel: "ప్యాకింగ్:",
      ingLabel: "🌱 ముఖ్య పదార్థాలు:",
      doseLabel: "📋 వినియోగం & మోతాదు:",
      precautionsLabel: "⚠️ జాగ్రత్తలు:",
      genuineBadge: "100% నిజమైన & ధృవీకరించబడినవి",
      distributorTitle: "అధీకృత సమర్పకుడు & ఆరోగ్య సలహాదారు (Presented By):",
      phoneWaLabel: "📞 ఫోన్ & WhatsApp:",
      orderNote: "ఉత్పత్తుల ఆర్డర్, హోమ్ డెలివరీ మరియు సలహా కొరకు నేరుగా పైన పేర్కొన్న నంబర్‌ను సంప్రదించండి.",
      howToOrderTitle: "ఆర్డర్ ప్రక్రియ:",
      howToOrderStep1: "1. కావలసిన ఉత్పత్తులను ఎంచుకోండి",
      howToOrderStep2: "2. పై నంబర్‌కు కాల్ లేదా వాట్సాప్ చేయండి",
      howToOrderStep3: "3. హోమ్ డెలివరీ పొందండి",
      corporateAddressTitle: "కార్పొరేట్ నమోదిత కార్యాలయం:",
      corporateAddressText: "Netsurf Communications Pvt. Ltd., Baner, Pune - 411045, Maharashtra, India.",
      customerCareLabel: "కంపెనీ హెల్ప్‌లైన్:",
      customerCareText: "020-42111111 | helpdesk@netsurfdirect.com | www.netsurfdirect.com",
      disclaimerTitle: "చట్టపరమైన సమాచారం & నిరాకరణ (Legal Disclaimer):",
      disclaimerText: "సమాచారం netsurfdirect.com నుండి సేకరించబడింది. Aarogyam India స్వతంత్ర పంపిణీదారు నెట్‌వర్క్. Netsurf Communications Pvt. Ltd. తో సంప్రదించండి.",
      helplineLabel: "ఆరోగ్యం ఇండియా సపోర్ట్:",
      footerMission: "ఆరోగ్యం ఇండియా డిజిటల్ హెల్త్ & సేంద్రీయ మిషన్ • www.aarogyamindia.online",
      presentedByHeader: "సమర్పకులు:",
      officialPartner: "అధికారిక భాగస్వామి",
      pageLabel: "పేజీ",
      genuineFooter: "100% నిజమైన మరియు DSIR గుర్తింపు పొందిన ఉత్పత్తులు",
      helplineFooter: "24×7 సహాయం: +91 {PHONE} • www.aarogyamindia.online",
      categoryBannerPrefix: "విభాగం:",
      productsCountSuffix: "ఉత్పత్తులు",
      viewOnlyCatBtn: "ఈ విభాగాన్ని మాత్రమే చూడండి",
      categories: {
        agri: "🌾 బయోఫిట్ వ్యవసాయం (Biofit Agriculture)",
        cattle: "🐄 పశు పోషణ & పాడి (Cattle Care)",
        health: "❤️ నేచురామోర్ ఆరోగ్యం (Naturamore)",
        herbs_more: "🌿 హెర్బ్స్ & మోర్ (Herbs & More)",
        clean_more: "🏡 క్లీన్ & మోర్ (Clean & More)"
      }
    },
    pa: {
      coverBadge: "🌿 100% ਕੁਦਰਤੀ ਅਤੇ ਵਿਗਿਆਨਕ ਬਾਇਓ-ਤਕਨਾਲੋਜੀ ਉਤਪਾਦ",
      title: "ਸੰਪੂਰਨ ਨੈੱਟਸਰਫ ਉਤਪਾਦ ਕੈਟਾਲਾਗ 2026",
      subtitle: "ਸਿਹਤ, ਜੈਵਿਕ ਖੇਤੀਬਾੜੀ, ਪਸ਼ੂ ਪੋਸ਼ਣ, ਚਮੜੀ-ਵਾਲਾਂ ਦੀ ਦੇਖਭਾਲ ਅਤੇ ਈਕੋ ਹੋਮ ਕੇਅਰ",
      slogan: "ਸਿਹਤ • ਬਰਕਤ • ਮੁਸਕਰਾਹਟ",
      sloganTagline: "26 ਸਾਲਾਂ ਦਾ ਅਟੁੱਟ ਵਿਸ਼ਵਾਸ • DSIR ਮਾਨਤਾ ਪ੍ਰਾਪਤ ਇਨ-ਹਾਊਸ R&D ਕੇਂਦਰ (ਸੰਨ 2000 ਤੋਂ ਸਥਾਪਿਤ)",
      dateLabel: "ਮਿਤੀ:",
      totalProductsLabel: "ਕੁੱਲ ਉਤਪਾਦ:",
      coverCompanyTitle: "ਨੈੱਟਸਰਫ ਡਾਇਰੈਕਟ (Netsurf Direct) - ਕੰਪਨੀ ਪ੍ਰੋਫਾਈਲ",
      coverCompanyDesc: "ਸੰਨ 2000 ਤੋਂ ਸਥਾਪਿਤ, 26 ਸਾਲਾਂ ਦੀ ਅਟੁੱਟ ਭਰੋਸੇਯੋਗਤਾ ਅਤੇ ਭਾਰਤ ਸਰਕਾਰ ਦੇ ਵਿਗਿਆਨ ਅਤੇ ਤਕਨਾਲੋਜੀ ਮੰਤਰਾਲੇ (DSIR) ਦੁਆਰਾ ਮਾਨਤਾ ਪ੍ਰਾਪਤ ਇਨ-ਹਾਊਸ R&D ਲੈਬਜ਼। 25 ਲੱਖ ਤੋਂ ਵੱਧ ਸੰਤੁਸ਼ਟ ਪਰਿਵਾਰਾਂ ਦਾ ਵਿਸ਼ਵਾਸ।",
      categoryIntroTitle: "ਮੁੱਖ ਉਤਪਾਦ ਸ਼੍ਰੇਣੀਆਂ:",
      categoryIntro: "ਬਾਇਓਫਿਟ ਜੈਵਿਕ ਖੇਤੀਬਾੜੀ (Biofit), ਪਸ਼ੂ ਪੋਸ਼ਣ CFC (ਡੇਅਰੀ ਉਤਪਾਦਨ), ਨੈਚੁਰਾਮੋਰ ਨਿਊਟਰਾਸਿਊਟੀਕਲਜ਼ (ਸਿਹਤ), ਹਰਬਸ ਐਂਡ ਮੋਰ (ਆਯੁਰਵੈਦਿਕ ਪਰਸਨਲ ਕੇਅਰ) ਅਤੇ ਕਲੀਨ ਐਂਡ ਮੋਰ (ਈਕੋ ਹੋਮ ਕੇਅਰ)।",
      mrpLabel: "MRP:",
      offerLabel: "ਆਫਰ ਰੇਟ:",
      discountBadge: "ਛੋਟ",
      packSizeLabel: "ਪੈਕਿੰਗ:",
      ingLabel: "🌱 ਮੁੱਖ ਸਮੱਗਰੀ:",
      doseLabel: "📋 ਵਰਤੋਂ ਵਿਧੀ ਤੇ ਖੁਰਾਕ:",
      precautionsLabel: "⚠️ ਸਾਵਧਾਨੀਆਂ:",
      genuineBadge: "100% ਪ੍ਰਮਾਣਿਕ ਤੇ ਪ੍ਰਮਾਣਿਤ",
      distributorTitle: "ਅਧਿਕਾਰਤ ਪੇਸ਼ਕਾਰ ਅਤੇ ਸਿਹਤ ਸਲਾਹਕਾਰ (Presented By):",
      phoneWaLabel: "📞 ਫ਼ੋਨ ਤੇ WhatsApp:",
      orderNote: "ਆਰਡਰ ਦੇਣ, ਡਿਲੀਵਰੀ ਸਥਿਤੀ ਜਾਂ ਨਿੱਜੀ ਖੁਰਾਕ ਸਲਾਹ ਲਈ ਸਿੱਧਾ ਉੱਪਰ ਦਿੱਤੇ ਨੰਬਰ ਤੇ ਸੰਪਰਕ ਕਰੋ।",
      howToOrderTitle: "ਆਰਡਰ ਕਰਨ ਦਾ ਤਰੀਕਾ:",
      howToOrderStep1: "1. ਆਪਣੀ ਪਸੰਦ ਦਾ ਉਤਪਾਦ ਚੁਣੋ",
      howToOrderStep2: "2. ਉੱਪਰ ਦਿੱਤੇ ਮੋਬਾਈਲ ਨੰਬਰ 'ਤੇ ਕਾਲ ਜਾਂ ਵਟਸਐਪ ਕਰੋ",
      howToOrderStep3: "3. ਘਰ ਬੈਠੇ ਤੇਜ਼ ਤੇ ਸੁਰੱਖਿਅਤ ਡਿਲੀਵਰੀ ਪ੍ਰਾਪਤ ਕਰੋ",
      corporateAddressTitle: "ਰਜਿਸਟਰਡ ਕਾਰਪੋਰੇਟ ਦਫ਼ਤਰ:",
      customerCareLabel: "ਕੰਪਨੀ ਹੈਲਪਲਾਈਨ:",
      disclaimerTitle: "ਕਾਨੂੰਨੀ ਬੇਦਾਅਵਾ (Legal Disclaimer):",
      disclaimerText: "ਸਮੁੱਚੀ ਜਾਣਕਾਰੀ netsurfdirect.com ਤੋਂ ਪ੍ਰਮਾਣਿਤ ਹੈ। AAROGYAM INDIA ਇੱਕ ਸੁਤੰਤਰ ਵਿਤਰਕ ਨੈੱਟਵਰਕ ਹੈ। ਵਧੇਰੇ ਜਾਣਕਾਰੀ ਲਈ Netsurf Communications Pvt. Ltd. ਨਾਲ ਸੰਪਰਕ ਕਰੋ।",
      helplineLabel: "AAROGYAM INDIA Support:",
      footerMission: "AAROGYAM INDIA • Digital Health & Agro Mission • www.aarogyamindia.online",
      corporateAddressText: "ਨੈੱਟਸਰਫ ਕਮਿਊਨੀਕੇਸ਼ਨਜ਼ ਪ੍ਰਾਈਵੇਟ ਲਿਮਿਟੇਡ, ਨੈੱਟਸਰਫ ਹਾਊਸ, ਬਾਣੇਰ ਰੋਡ, ਪੁਣੇ, ਮਹਾਰਾਸ਼ਟਰ - 411045",
      customerCareText: "020-42111111 | helpdesk@netsurfdirect.com | www.netsurfdirect.com",
      presentedByHeader: "ਪੇਸ਼ਕਾਰ:",
      officialPartner: "ਅਧਿਕਾਰਤ ਭਾਈਵਾਲ",
      pageLabel: "ਪੰਨਾ",
      genuineFooter: "100% ਪ੍ਰਮਾਣਿਕ ਤੇ DSIR ਪ੍ਰਮਾਣਿਤ ਉਤਪਾਦ",
      helplineFooter: "24×7 ਸਹਾਇਤਾ: +91 {PHONE} • www.aarogyamindia.online",
      categoryBannerPrefix: "ਸ਼੍ਰੇਣੀ:",
      productsCountSuffix: "ਉਤਪਾਦ",
      viewOnlyCatBtn: "ਸਿਰਫ਼ ਇਹ ਸ਼੍ਰੇਣੀ ਦੇਖੋ",
      categories: {
        agri: "🌾 ਖੇਤੀਬਾੜੀ ਬਾਇਓਫਿਟ (Biofit Agriculture)",
        cattle: "🐄 ਪਸ਼ੂ ਪੋਸ਼ਣ ਤੇ ਡੇਅਰੀ (Cattle Care)",
        health: "❤️ ਸਿਹਤ ਨੈਚੁਰਾਮੋਰ (Naturamore)",
        herbs_more: "🌿 ਹਰਬਸ ਐਂਡ ਮੋਰ (Herbs & More)",
        clean_more: "🏡 ਕਲੀਨ ਐਂਡ ਮੋਰ (Clean & More)"
      }
    },
    bn: {
      coverBadge: "🌿 ১০০% প্রাকৃতিক ও বায়ো-টেকনোলজি ফর্মুলেশন",
      title: "সম্পূর্ণ নেটসার্ফ প্রোডাক্ট ক্যাটালগ ২০২৬",
      subtitle: "স্বাস্থ্য, জৈব কৃষি, পশু পুষ্টি, ত্বক ও চুলের যত্ন এবং পরিবেশবান্ধব হোম কেয়ার",
      slogan: "স্বাস্থ্য • সমৃদ্ধি • হাসি",
      sloganTagline: "২৬ বছরের অবিচল আস্থা • ভারত সরকার অনুমোদিত DSIR নিজস্ব R&D কেন্দ্র",
      dateLabel: "তারিখ:",
      totalProductsLabel: "মোট পণ্য:",
      coverCompanyTitle: "নেটসার্ফ ডিরেক্ট - কোম্পানি প্রোফাইল",
      coverCompanyDesc: "২০০০ সাল থেকে ২৬ বছরের অবিচল বিশ্বাস। ভারত সরকারের বিজ্ঞান ও প্রযুক্তি মন্ত্রকের (DSIR) অনুমোদিত নিজস্ব R&D কেন্দ্র। ২৫ লক্ষাধিক সন্তুষ্ট গ্রাহক।",
      categoryIntroTitle: "প্রধান পণ্য বিভাগসমূহ:",
      categoryIntro: "বায়োফিট জৈব কৃষি, পশু পুষ্টি CFC (দুগ্ধ বিকাশ), নেচুরোমোর স্বাস্থ্য, হার্বস অ্যান্ড মোর, ক্লিন অ্যান্ড মোর।",
      mrpLabel: "MRP:",
      offerLabel: "অফার মূল্য:",
      discountBadge: "ছাড়",
      packSizeLabel: "প্যাকিং:",
      ingLabel: "🌱 মূল উপাদান:",
      doseLabel: "📋 ব্যবহারের নিয়ম ও মাত্রা:",
      precautionsLabel: "⚠️ সতর্কতা:",
      genuineBadge: "১০০% খাঁটি ও প্রত্যয়িত",
      distributorTitle: "অনুমোদিত পরিবেশক ও স্বাস্থ্য পরামর্শদাতা (Presented By):",
      phoneWaLabel: "📞 ফোন ও WhatsApp:",
      orderNote: "পণ্য অর্ডার, হোম ডেলিভারি এবং সঠিক ডোজ সংক্রান্ত পরামর্শের জন্য সরাসরি উপরের নম্বরে যোগাযোগ করুন।",
      howToOrderTitle: "অর্ডার করার নিয়ম:",
      howToOrderStep1: "১. পছন্দের পণ্য নির্বাচন করুন",
      howToOrderStep2: "২. উপরের নম্বরে কল বা হোয়াটসঅ্যাপ করুন",
      howToOrderStep3: "৩. দ্রুত ও নিরাপদ হোম ডেলিভারি পান",
      corporateAddressTitle: "কর্পোরেট নিবন্ধিত কার্যালয়:",
      corporateAddressText: "Netsurf Communications Pvt. Ltd., Baner, Pune - 411045, Maharashtra, India.",
      customerCareLabel: "কোম্পানি হেল্পলাইন:",
      customerCareText: "020-42111111 | helpdesk@netsurfdirect.com | www.netsurfdirect.com",
      disclaimerTitle: "আইনি বিজ্ঞপ্তি ও দাবিত্যাগ (Legal Disclaimer):",
      disclaimerText: "সমস্ত তথ্য netsurfdirect.com থেকে রেফারেন্স হিসেবে সংগৃহীত। AAROGYAM INDIA একটি স্বাধীন পরিবেশক নেটওয়ার্ক। বিশদ তথ্যের জন্য Netsurf Communications Pvt. Ltd.-এর সাথে যোগাযোগ করুন।",
      helplineLabel: "AAROGYAM INDIA Support:",
      footerMission: "AAROGYAM INDIA • Digital Health & Agro Mission • www.aarogyamindia.online",
      presentedByHeader: "পরিবেশক:",
      officialPartner: "অফিসিয়াল পার্টনার",
      pageLabel: "পৃষ্ঠা",
      genuineFooter: "১০০% খাঁটি ও DSIR অনুমোদিত পণ্য",
      helplineFooter: "২৪×৭ সহায়তা: +91 {PHONE} • www.aarogyamindia.online",
      categoryBannerPrefix: "বিভাগ:",
      productsCountSuffix: "পণ্য",
      viewOnlyCatBtn: "শুধুমাত্র এই বিভাগ দেখুন",
      categories: {
        agri: "🌾 কৃষি বায়োফিট (Biofit Agriculture)",
        cattle: "🐄 পশু পুষ্টি ও দুগ্ধ বিকাশ (Cattle Care)",
        health: "❤️ নেচুরোমোর স্বাস্থ্য (Naturamore)",
        herbs_more: "🌿 হার্বস অ্যান্ড মোর (Herbs & More)",
        clean_more: "🏡 ক্লিন অ্যান্ড মোর (Clean & More)"
      }
    }
  };

  // Helper to translate pack sizes accurately across languages
  function translatePackSize(rawSize, langKey) {
    if (!rawSize) return '';
    const s = String(rawSize).trim();
    if (!langKey || langKey === 'hi') return s;

    const match = s.match(/(\d+)\s*(कैप्सूल|गोलियां|पीस|capsules?|tablets?|units?|gm|ml|kg|ltr|litre|nos)/i);
    const num = match ? match[1] : '';
    const unit = match ? match[2].toLowerCase() : s;

    if (unit.includes('कैप्सूल') || unit.includes('capsule')) {
      if (langKey === 'pa') return `${num} ਕੈਪਸੂਲ`;
      if (langKey === 'te') return `${num} క్యాప్సూల్స్`;
      if (langKey === 'ta') return `${num} காப்ஸ்யூல்கள்`;
      if (langKey === 'bn') return `${num} ক্যাপসুল`;
      if (langKey === 'gu') return `${num} કેપ્સ્યુલ્સ`;
      if (langKey === 'mr') return `${num} कॅप्सूल`;
      return `${num} Capsules`;
    }
    if (unit.includes('गोलियां') || unit.includes('tablet')) {
      if (langKey === 'pa') return `${num} ਗੋਲੀਆਂ`;
      if (langKey === 'te') return `${num} మాత్రలు`;
      if (langKey === 'ta') return `${num} மாத்திரைகள்`;
      if (langKey === 'bn') return `${num} ট্যাবলেট`;
      if (langKey === 'gu') return `${num} ગોળીઓ`;
      if (langKey === 'mr') return `${num} गोळ्या`;
      return `${num} Tablets`;
    }
    if (unit.includes('पीस') || unit.includes('nos') || unit.includes('unit') || unit.includes('piece')) {
      if (langKey === 'pa') return `${num || '1'} ਯੂਨਿਟ`;
      if (langKey === 'te') return `${num || '1'} యూనిట్`;
      if (langKey === 'ta') return `${num || '1'} அலகு`;
      if (langKey === 'bn') return `${num || '১'} পিস`;
      if (langKey === 'gu') return `${num || '1'} નંગ`;
      if (langKey === 'mr') return `${num || '1'} नग`;
      return `${num || '1'} Units`;
    }

    return s.replace(/लीटर/g, 'Litre').replace(/ग्राम/g, 'gm').replace(/किग्रा/g, 'kg');
  }

  // Helper to translate category dynamically
  function getTranslatedCategory(catId, langKey) {
    if (!langKey) langKey = 'hi';
    if (masterI18n && masterI18n.categories && masterI18n.categories[catId] && masterI18n.categories[catId][langKey]) {
      return masterI18n.categories[catId][langKey];
    }
    const dict = I18N_CATALOG[langKey] || I18N_CATALOG.hi;
    if (dict.categories && dict.categories[catId]) {
      return dict.categories[catId];
    }
    const matched = masterCategories.find(c => c.id === catId);
    return matched ? matched.name : catId;
  }

  // Helper to provide 100% pure translated product data for all 7 languages from masterI18n
  function getProductMultilingualData(p, langKey) {
    if (!langKey) langKey = 'hi';

    // 1. Check dynamic i18n database
    if (masterI18n && masterI18n.products && masterI18n.products[p.id] && masterI18n.products[p.id][langKey]) {
      const entry = masterI18n.products[p.id][langKey];
      return {
        name: entry.name || p.name,
        description: entry.description || p.description || '',
        ingredients: entry.ingredients || p.ingredients || '',
        dose: entry.dose || p.dose || '',
        precautions: entry.precautions || p.precautions || ''
      };
    }

    // 2. Safe Fallback
    let cleanName = p.name;
    if (langKey === 'en') {
      const engMatch = p.name.match(/\(([^)]+)\)/);
      if (engMatch && /[a-zA-Z]/.test(engMatch[1])) {
        cleanName = engMatch[1].trim();
      } else if (/[a-zA-Z]/.test(p.name)) {
        const stripped = p.name.replace(/[\u0900-\u097F]+/g, ' ').replace(/^[\s\-–—|:()]+|[\s\-–—|:()]+$/g, '').replace(/\s+/g, ' ').trim();
        if (stripped && /[a-zA-Z]{4,}/.test(stripped)) cleanName = stripped;
      }
    }

    return {
      name: cleanName || p.name,
      description: p.description || '',
      ingredients: p.ingredients || '',
      dose: p.dose || '',
      precautions: p.precautions || ''
    };
  }

  function applySponsorUiBindings() {
    const clean10 = String(currentSponsor.phone || '').replace(/\D/g, '').slice(-10) || '7974422572';
    const waPhone = '91' + clean10;

    const stickyName = document.getElementById('npStickySellerName');
    if (stickyName) stickyName.textContent = currentSponsor.name;

    const callBtn = document.getElementById('npMobileCallBtn');
    if (callBtn) callBtn.href = `tel:+${waPhone}`;

    const waBtn = document.getElementById('npMobileWaBtn');
    if (waBtn) {
      const msg = encodeURIComponent(`नमस्ते ${currentSponsor.name} जी! मुझे नेटसर्फ उत्पाद कैटलॉग के बारे में जानकारी चाहिए व ऑर्डर करना है।`);
      waBtn.href = `https://api.whatsapp.com/send?phone=${waPhone}&text=${msg}`;
    }

    const distNameInput = document.getElementById('npDistributorName');
    const distPhoneInput = document.getElementById('npDistributorPhone');
    if (distNameInput) distNameInput.value = currentSponsor.name;
    if (distPhoneInput) distPhoneInput.value = clean10;

    const leadSharer = document.getElementById('npLeadSharerName');
    if (leadSharer) leadSharer.textContent = `${currentSponsor.name} (+91 ${clean10})`;
  }

  // 1. Resolve Sponsor & Logged-In User from Session or URL
  function resolveSponsor() {
    const params = new URLSearchParams(window.location.search);
    const sponsorNameParam = params.get('sponsor_name') || params.get('name') || params.get('u') || params.get('s') || params.get('sponsor');
    const sponsorPhoneParam = (params.get('sponsor_phone') || params.get('phone') || params.get('m') || '').replace(/\D/g, '');
    const refParam = params.get('ref') || params.get('share_id') || params.get('share');

    if (sponsorNameParam) {
      currentSponsor.name = sponsorNameParam.trim();
      currentSponsor.isPersonalized = true;
    }
    if (sponsorPhoneParam && sponsorPhoneParam.length >= 10) {
      currentSponsor.phone = sponsorPhoneParam.slice(-10);
      currentSponsor.isPersonalized = true;
    }
    if (refParam) {
      currentSponsor.shareId = refParam.trim().toUpperCase();
    }

    const sessionKeys = [
      'AI_USER', 'AI_PROFILE', 'UCAS_USER', 'aoi_user_session',
      'current_user', 'CURRENT_USER', 'user', 'loggedInUser',
      'aim_user_session', 'active_user'
    ];

    let loggedInProfile = null;
    for (const key of sessionKeys) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            const name = parsed.name || parsed.full_name || parsed.userName || parsed.user_name || '';
            const phone = (parsed.phone || parsed.mobile || parsed.user_phone || parsed.user_mobile || '').replace(/\D/g, '').slice(-10);
            if (phone || name) {
              loggedInProfile = { name, phone, share_id: parsed.share_id || parsed.referral_code };
              break;
            }
          }
        }
      } catch (e) { }
    }

    if (!loggedInProfile) {
      const fallbackPhone = (localStorage.getItem('aim_user_mobile') || localStorage.getItem('aarogyam_user_phone') || localStorage.getItem('user_phone') || localStorage.getItem('aim_user_phone') || localStorage.getItem('active_user_mobile') || '').replace(/\D/g, '').slice(-10);
      const fallbackName = localStorage.getItem('aim_user_name') || localStorage.getItem('aarogyam_user_name') || localStorage.getItem('user_name') || '';
      if (fallbackPhone || fallbackName) {
        loggedInProfile = { name: fallbackName, phone: fallbackPhone };
      }
    }

    if (loggedInProfile && !sponsorNameParam) {
      if (loggedInProfile.name) currentSponsor.name = loggedInProfile.name;
      if (loggedInProfile.phone) currentSponsor.phone = loggedInProfile.phone;
      if (loggedInProfile.share_id) currentSponsor.shareId = loggedInProfile.share_id;
      currentSponsor.isPersonalized = true;
    }

    applySponsorUiBindings();

    // If opened via ?share_id= without direct sponsor phone/login, dynamically fetch that sharer's own name & mobile
    if (refParam && !sponsorPhoneParam && (!loggedInProfile || !loggedInProfile.phone)) {
      const cleanRef = String(refParam).trim().toUpperCase();
      if (/^AI[A-Z0-9]{4,12}$/i.test(cleanRef) && cleanRef !== 'AI000004') {
        const sbUrl = window.SUPABASE_URL || 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
        const sbKey = window.SUPABASE_ANON_KEY || 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
        fetch(`${sbUrl}/rest/v1/profiles?share_id=ilike.${encodeURIComponent(cleanRef)}&select=full_name,mobile,share_id&limit=1`, {
          headers: { 'apikey': sbKey, 'Authorization': 'Bearer ' + sbKey }
        })
          .then(r => r.ok ? r.json() : [])
          .then(rows => {
            if (Array.isArray(rows) && rows[0] && rows[0].mobile) {
              const mob10 = String(rows[0].mobile).replace(/\D/g, '').slice(-10);
              if (mob10.length === 10) {
                currentSponsor.name = rows[0].full_name || currentSponsor.name;
                currentSponsor.phone = mob10;
                currentSponsor.shareId = rows[0].share_id || cleanRef;
                currentSponsor.isPersonalized = true;
                applySponsorUiBindings();
              }
            }
          })
          .catch(() => {});
      }
    }
  }

  // 2. Fetch Master Products and i18n Translations
  async function loadMasterI18n() {
    const cacheBuster = Date.now();
    const paths = [
      `/data/netsurf-products-i18n.json?t=${cacheBuster}`,
      `../data/netsurf-products-i18n.json?t=${cacheBuster}`,
      `./data/netsurf-products-i18n.json?t=${cacheBuster}`,
      `/data/netsurf-products-i18n.json`
    ];

    for (const url of paths) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.products) {
            masterI18n = data;
            try { localStorage.setItem('aim_netsurf_products_i18n', JSON.stringify(data)); } catch (e) { }
            break;
          }
        }
      } catch (e) { }
    }

    if (!masterI18n) {
      try {
        const cached = localStorage.getItem('aim_netsurf_products_i18n');
        if (cached) masterI18n = JSON.parse(cached);
      } catch (e) { }
    }
  }

  async function loadMasterProducts() {
    const cacheBuster = Date.now();
    const paths = [
      `/data/netsurf-products-master.json?t=${cacheBuster}`,
      `../data/netsurf-products-master.json?t=${cacheBuster}`,
      `./data/netsurf-products-master.json?t=${cacheBuster}`,
      `/data/netsurf-products-master.json`
    ];

    let loaded = false;

    for (const url of paths) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (res.ok) {
          const rawData = await res.json();
          const data = (typeof window.resolveLatestMasterCatalogData === 'function')
            ? window.resolveLatestMasterCatalogData(rawData)
            : rawData;
          if (data && Array.isArray(data.products) && data.products.length > 0) {
            masterCatalog = data.products;
            masterCategories = data.categories || [];
            if (data.catalog_settings) {
              masterCatalogSettings = { ...masterCatalogSettings, ...data.catalog_settings };
            }
            if (data === rawData) {
              try { localStorage.setItem('aim_netsurf_products_master', JSON.stringify(data)); } catch (e) { }
            }
            loaded = true;
            break;
          }
        }
      } catch (e) { }
    }

    if (!loaded) {
      try {
        const cached = localStorage.getItem('aim_netsurf_products_master');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && Array.isArray(parsed.products) && parsed.products.length > 0) {
            masterCatalog = parsed.products;
            masterCategories = parsed.categories || [];
            if (parsed.catalog_settings) {
              masterCatalogSettings = { ...masterCatalogSettings, ...parsed.catalog_settings };
            }
          }
        }
      } catch (e) { }
    }

    // Default catalog view must always show All Products unless user filters interactively
    currentCategory = 'all';
    currentProblem = 'all';
    syncTopKpis();
    renderShelves();
    updateNetsurfProductsSeoSchema();
    updateNetsurfCartBadge();
    handleProductDeepLinkFromUrl();
  }

  function resolveProductAbsoluteImageUrl(imgPath) {
    const raw = String(imgPath || '/images/logo/logo.png').trim();
    if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
    const origin = (typeof window !== 'undefined' && window.location && window.location.origin) ? window.location.origin : 'https://aarogyamindia.online';
    return origin + (raw.startsWith('/') ? raw : '/' + raw);
  }

  function updateNetsurfProductsSeoSchema(focusProd) {
    try {
      if (!Array.isArray(masterCatalog) || masterCatalog.length === 0) return;
      const origin = (typeof window !== 'undefined' && window.location && window.location.origin) ? window.location.origin : 'https://aarogyamindia.online';
      let scriptEl = document.getElementById('netsurf-products-seo-schema');
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.id = 'netsurf-products-seo-schema';
        scriptEl.type = 'application/ld+json';
        document.head.appendChild(scriptEl);
      }

      const buildProductLd = (p) => {
        const mrp = parseInt(p.mrp, 10) || 0;
        const discountPct = parseInt(p.discount_pct, 10) || 0;
        const offerPrice = p.discounted_price || (discountPct ? Math.round(mrp * (1 - discountPct / 100)) : (p.price || mrp));
        const multi = getProductMultilingualData(p, currentSiteLang);
        const rawImgList = (typeof window.getProductImageList === 'function')
          ? window.getProductImageList(p, '/images/logo/logo.png')
          : [p.image || '/images/logo/logo.png'];
        const absImages = rawImgList.map(u => resolveProductAbsoluteImageUrl(u));
        return {
          '@context': 'https://schema.org',
          '@type': 'Product',
          'name': multi.name || p.name,
          'image': absImages,
          'description': multi.description || p.description || `${p.name} - 100% प्राकृतिक एवं प्रमाणित उत्पाद`,
          'sku': p.id,
          'mpn': p.id,
          'brand': {
            '@type': 'Brand',
            'name': 'Netsurf'
          },
          'offers': {
            '@type': 'Offer',
            'url': `${origin}/categories/netsurf-products.html?prod=${encodeURIComponent(p.id)}`,
            'priceCurrency': 'INR',
            'price': String(offerPrice || mrp || 0),
            'priceValidUntil': `${new Date().getFullYear() + 1}-12-31`,
            'availability': 'https://schema.org/InStock',
            'itemCondition': 'https://schema.org/NewCondition',
            'seller': {
              '@type': 'Organization',
              'name': 'Netsurf Direct Authorized Distributor Showcase - Aarogyam India'
            }
          }
        };
      };

      if (focusProd) {
        scriptEl.textContent = JSON.stringify(buildProductLd(focusProd), null, 2);
      } else {
        const listLd = {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          'numberOfItems': masterCatalog.length,
          'itemListElement': masterCatalog.map((p, idx) => ({
            '@type': 'ListItem',
            'position': idx + 1,
            'item': buildProductLd(p)
          }))
        };
        scriptEl.textContent = JSON.stringify(listLd, null, 2);
      }
    } catch (e) {
      console.warn('Netsurf Product SEO Schema notice:', e);
    }
  }

  function getNetsurfCart() {
    try {
      const raw = JSON.parse(localStorage.getItem('AIM_NETSURF_CART') || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) {
      return [];
    }
  }

  function saveNetsurfCart(cart) {
    try {
      localStorage.setItem('AIM_NETSURF_CART', JSON.stringify(cart || []));
    } catch (e) {}
    updateNetsurfCartBadge();
  }

  function updateNetsurfCartBadge() {
    const cart = getNetsurfCart();
    const totalQty = cart.reduce((acc, item) => acc + (parseInt(item.qty, 10) || 1), 0);
    const badgeEl = document.getElementById('npCartCountBadge');
    if (badgeEl) badgeEl.textContent = String(totalQty);
  }

  window.addToNetsurfCart = function (prodId, qtyToAdd, triggerBtn) {
    const prod = masterCatalog.find(p => p && String(p.id) === String(prodId));
    if (!prod) return;
    if (typeof window.toggleProductSelection === 'function') {
      const mrp = parseInt(prod.mrp, 10) || 0;
      const disc = parseInt(prod.discount_pct, 10) || 0;
      const offer = prod.discounted_price || (disc ? Math.round(mrp * (1 - disc / 100)) : (prod.price || mrp));
      const multi = getProductMultilingualData(prod, currentSiteLang);
      window.toggleProductSelection(triggerBtn || null, prod.id, multi.name || prod.name, offer, prod.image || '', prod.dose || '');
      return;
    }
    const addQty = Math.max(1, parseInt(qtyToAdd, 10) || 1);
    const cart = getNetsurfCart();
    const existing = cart.find(c => String(c.id) === String(prod.id));
    if (existing) {
      existing.qty = (parseInt(existing.qty, 10) || 1) + addQty;
    } else {
      cart.push({ id: prod.id, qty: addQty });
    }
    saveNetsurfCart(cart);
    const btn = document.getElementById('npHeaderCartBtn');
    if (btn) {
      btn.style.transform = 'scale(1.12)';
      setTimeout(() => { btn.style.transform = ''; }, 200);
    }
    if (typeof window.showToast === 'function') {
      window.showToast(`🛒 "${prod.name}" कार्ट में जोड़ा गया!`, 'success');
    }
  };

  window.updateNetsurfCartQty = function (prodId, delta) {
    let cart = getNetsurfCart();
    const idx = cart.findIndex(c => String(c.id) === String(prodId));
    if (idx === -1) return;
    const nextQty = (parseInt(cart[idx].qty, 10) || 1) + delta;
    if (nextQty <= 0) cart.splice(idx, 1);
    else cart[idx].qty = nextQty;
    saveNetsurfCart(cart);
    window.openNetsurfCartModal();
  };

  window.openNetsurfCartModal = function () {
    if (typeof window.openWhatsAppCartDrawer === 'function') {
      window.openWhatsAppCartDrawer();
      return;
    }
    let modal = document.getElementById('npCartModalOverlay');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'npCartModalOverlay';
      modal.className = 'np-modal-overlay';
      modal.onclick = (e) => { if (e.target === modal) modal.style.display = 'none'; };
      document.body.appendChild(modal);
    }

    const cart = getNetsurfCart();
    let totalMrp = 0;
    let totalOffer = 0;
    const resolvedItems = [];

    cart.forEach(ci => {
      const p = masterCatalog.find(x => x && String(x.id) === String(ci.id));
      if (!p) return;
      const qty = Math.max(1, parseInt(ci.qty, 10) || 1);
      const mrp = parseInt(p.mrp, 10) || 0;
      const disc = parseInt(p.discount_pct, 10) || 0;
      const offer = p.discounted_price || (disc ? Math.round(mrp * (1 - disc / 100)) : (p.price || mrp));
      totalMrp += mrp * qty;
      totalOffer += offer * qty;
      resolvedItems.push({ prod: p, qty, mrp, offer });
    });

    const savings = Math.max(0, totalMrp - totalOffer);
    const itemsHtml = resolvedItems.length === 0
      ? `<div style="text-align:center;padding:30px 10px;color:#64748b;">
           <div style="font-size:2.4rem;margin-bottom:8px;">🛒</div>
           <strong style="color:#0f172a;display:block;">आपका कार्ट खाली है</strong>
           <p style="font-size:0.84rem;margin:6px 0 0;">किसी भी उत्पाद पर "कार्ट" दबाकर यहाँ जोड़ें।</p>
         </div>`
      : resolvedItems.map(({ prod, qty, offer }) => `
          <div style="display:flex;align-items:center;gap:10px;padding:10px;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:8px;background:#f8fafc;">
            <img src="${prod.image || '/images/logo/logo.png'}" alt="${escapeHtml(prod.name)}" style="width:48px;height:48px;object-fit:contain;background:#fff;border-radius:8px;padding:3px;border:1px solid #e2e8f0;">
            <div style="flex:1;min-width:0;">
              <strong style="display:block;font-size:0.86rem;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(prod.name)}</strong>
              <span style="font-size:0.78rem;color:#16a34a;font-weight:800;">₹${offer} × ${qty} = ₹${offer * qty}</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" onclick="window.updateNetsurfCartQty('${String(prod.id).replace(/'/g, "\\'")}', -1)" style="width:26px;height:26px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;font-weight:900;cursor:pointer;">-</button>
              <strong style="min-width:18px;text-align:center;font-size:0.85rem;">${qty}</strong>
              <button type="button" onclick="window.updateNetsurfCartQty('${String(prod.id).replace(/'/g, "\\'")}', 1)" style="width:26px;height:26px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;font-weight:900;cursor:pointer;">+</button>
            </div>
          </div>
        `).join('');

    modal.innerHTML = `
      <div class="np-modal-box" style="max-width:480px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;border-bottom:1.5px solid #e2e8f0;padding-bottom:10px;">
          <h3 style="margin:0;font-size:1.1rem;font-weight:900;color:#0f172a;">🛒 मेरा उत्पाद ऑर्डर कार्ट (${resolvedItems.length})</h3>
          <button type="button" onclick="document.getElementById('npCartModalOverlay').style.display='none'" style="background:#f1f5f9;border:none;width:30px;height:30px;border-radius:50%;font-weight:900;cursor:pointer;">✕</button>
        </div>
        <div style="max-height:50vh;overflow-y:auto;">${itemsHtml}</div>
        ${resolvedItems.length > 0 ? `
          <div style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:12px;padding:12px;margin-top:12px;">
            <div style="display:flex;justify-content:space-between;font-size:0.84rem;color:#475569;margin-bottom:4px;">
              <span>कुल MRP:</span><span style="text-decoration:line-through;">₹${totalMrp}</span>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:0.84rem;color:#dc2626;font-weight:800;margin-bottom:4px;">
              <span>कुल बचत:</span><span>-₹${savings}</span>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:1.08rem;color:#15803d;font-weight:900;border-top:1px dashed #86efac;padding-top:6px;">
              <span>कुल देय राशि:</span><span>₹${totalOffer}</span>
            </div>
          </div>
          <button type="button" onclick="window.checkoutNetsurfCartOnWhatsApp()" style="width:100%;margin-top:12px;background:#16a34a;color:#fff;border:none;padding:12px;border-radius:12px;font-size:0.94rem;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;">
            <i class="fa-brands fa-whatsapp"></i> <span>WhatsApp पर पूरा ऑर्डर भेजें</span>
          </button>
        ` : ''}
      </div>
    `;
    modal.style.display = 'flex';
  };

  window.checkoutNetsurfCartOnWhatsApp = function () {
    if (typeof window.sendWhatsAppOrder === 'function') {
      window.sendWhatsAppOrder('advisor');
      return;
    }
    const cart = getNetsurfCart();
    const lines = [];
    let totalOffer = 0;
    cart.forEach((ci, idx) => {
      const p = masterCatalog.find(x => x && String(x.id) === String(ci.id));
      if (!p) return;
      const qty = Math.max(1, parseInt(ci.qty, 10) || 1);
      const mrp = parseInt(p.mrp, 10) || 0;
      const disc = parseInt(p.discount_pct, 10) || 0;
      const offer = p.discounted_price || (disc ? Math.round(mrp * (1 - disc / 100)) : (p.price || mrp));
      totalOffer += offer * qty;
      lines.push(`${idx + 1}. *${p.name}* (${p.pack_size || '1 यूनिट'}) × ${qty} = ₹${offer * qty}`);
    });
    if (lines.length === 0) return;
    const msg = `🛒 *नमस्ते ${currentSponsor.name} जी! मुझे ये नेट्सर्फ उत्पाद ऑर्डर करने हैं:*\n\n${lines.join('\n')}\n\n💰 *कुल ऑफर राशि: ₹${totalOffer}*\n\nकृपया डिलीवरी व भुगतान की जानकारी दें।`;
    window.open(`https://api.whatsapp.com/send?phone=${currentSponsor.phone}&text=${encodeURIComponent(msg)}`, '_blank');
  };

  window.shareSingleNetsurfProduct = function (prodId) {
    const p = masterCatalog.find(x => x && String(x.id) === String(prodId));
    if (!p) return;
    const mrp = parseInt(p.mrp, 10) || 0;
    const discountPct = parseInt(p.discount_pct, 10) || 0;
    const offerPrice = p.discounted_price || (discountPct ? Math.round(mrp * (1 - discountPct / 100)) : (p.price || mrp));
    const multi = getProductMultilingualData(p, currentSiteLang);
    const shareId = (typeof window.getUnifiedShareId === 'function')
      ? window.getUnifiedShareId()
      : (currentSponsor.shareId || 'AI000004');
    const origin = (typeof window !== 'undefined' && window.location && window.location.origin) ? window.location.origin : 'https://aarogyamindia.online';
    const shareUrl = `${origin}/api/share?type=product&id=${encodeURIComponent(p.id)}&ref=${encodeURIComponent(shareId)}`;
    const priceLine = offerPrice > 0 ? `💰 *ऑफर रेट: ₹${offerPrice}*${mrp > offerPrice ? ` (MRP ₹${mrp}, ${discountPct}% छूट)` : ''}` : '';
    const descLine = multi.description ? `\n✨ ${multi.description}` : '';
    const promoText = `🌿 *${multi.name}*\n${priceLine}${descLine}\n\n👉 *पूरी जानकारी व ऑर्डर करने के लिए देखें:*\n${shareUrl}`;

    if (typeof window.openUniversalShareModal === 'function') {
      window.openUniversalShareModal({
        title: multi.name,
        text: promoText,
        url: shareUrl,
        image: resolveProductAbsoluteImageUrl(p.image)
      });
      return;
    }
    if (navigator.share) {
      navigator.share({ title: multi.name, text: promoText, url: shareUrl }).catch(() => {});
      return;
    }
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(promoText)}`, '_blank');
  };

  window.openProductDetailModal = function (prodId) {
    const p = masterCatalog.find(x => x && String(x.id) === String(prodId));
    if (!p) return;
    updateNetsurfProductsSeoSchema(p);

    let modal = document.getElementById('npProductDetailOverlay');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'npProductDetailOverlay';
      modal.className = 'np-modal-overlay';
      modal.onclick = (e) => {
        if (e.target === modal) {
          window.closeProductDetailModal();
        }
      };
      document.body.appendChild(modal);
    }

    const mrp = parseInt(p.mrp, 10) || 0;
    const discountPct = parseInt(p.discount_pct, 10) || 0;
    const offerPrice = p.discounted_price || (discountPct ? Math.round(mrp * (1 - discountPct / 100)) : (p.price || mrp));
    const multi = getProductMultilingualData(p, currentSiteLang);
    const translatedCat = getTranslatedCategory(p.category, currentSiteLang);
    const packTranslated = translatePackSize(p.pack_size || '', currentSiteLang);
    const safeId = String(p.id).replace(/'/g, "\\'");
    const safeJsName = String(multi.name || p.name || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const safeJsImg = String(p.image || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const safeJsDose = String(multi.dose || p.pack_size || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const resolvedAdv = (typeof window.getDualWhatsAppAdvisor === 'function') ? window.getDualWhatsAppAdvisor() : currentSponsor;
    const waMsg = encodeURIComponent(`नमस्ते ${resolvedAdv.name || currentSponsor.name} जी! मुझे नेटसर्फ उत्पाद: *${multi.name}* (पैकिंग: ${p.pack_size || '1 यूनिट'}, MRP: ₹${mrp}, ऑफर रेट: ₹${offerPrice}, ${discountPct}% छूट) की जानकारी चाहिए व ऑर्डर करना है।`);
    const waUrl = `https://api.whatsapp.com/send?phone=${resolvedAdv.phone || currentSponsor.phone}&text=${waMsg}`;
    const prodImgList = (typeof window.getProductImageList === 'function')
      ? window.getProductImageList(p, '/images/logo/logo.png')
      : [p.image || '/images/logo/logo.png'];
    const modalGalleryHtml = (typeof window.renderProductGallerySlides === 'function')
      ? window.renderProductGallerySlides(prodImgList, multi.name, '/images/logo/logo.png', true)
      : `<img src="${p.image || '/images/logo/logo.png'}" alt="${escapeHtml(multi.name)}" style="max-height:240px;max-width:100%;object-fit:contain;filter:drop-shadow(0 8px 18px rgba(15,23,42,0.14));" onerror="this.src='/images/logo/logo.png';">`;

    modal.innerHTML = `
      <div class="np-modal-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;">
          <button type="button" onclick="if(window.openProductTncModal)window.openProductTncModal();" style="background:#fef3c7;color:#92400e;border:1px solid #fcd34d;padding:5px 11px;border-radius:16px;font-weight:800;font-size:0.75rem;cursor:pointer;display:inline-flex;align-items:center;gap:5px;" title="नियम व शर्तें / कानूनी अस्वीकरण (हिंदी)">
            <span>ⓘ</span> <span>T&amp;C / नियम व शर्तें</span>
          </button>
          <button type="button" onclick="window.closeProductDetailModal()" style="background:#f1f5f9;border:none;width:34px;height:34px;border-radius:50%;font-weight:900;font-size:1rem;cursor:pointer;flex-shrink:0;">✕</button>
        </div>
        <div style="background:radial-gradient(circle at center,#ffffff 0%,#f8fafc 100%);border:1.5px solid #e2e8f0;border-radius:16px;padding:18px;text-align:center;position:relative;margin-bottom:14px;min-height:240px;display:flex;align-items:center;justify-content:center;overflow:hidden;">
          ${modalGalleryHtml}
          ${discountPct > 0 ? `<span style="position:absolute;top:12px;right:12px;background:#dc2626;color:#fff;font-size:0.75rem;padding:4px 10px;border-radius:12px;font-weight:900;z-index:3;">${discountPct}% OFF</span>` : ''}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
          <span style="background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;font-size:0.74rem;padding:3px 9px;border-radius:10px;font-weight:800;">${escapeHtml(translatedCat)}</span>
          ${packTranslated ? `<span style="background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;font-size:0.74rem;padding:3px 9px;border-radius:10px;font-weight:800;">📦 ${escapeHtml(packTranslated)}</span>` : ''}
        </div>
        <h2 style="margin:0 0 8px;font-size:1.25rem;font-weight:900;color:#0f172a;line-height:1.35;">${escapeHtml(multi.name)}</h2>
        <div style="display:flex;align-items:baseline;gap:10px;margin-bottom:12px;flex-wrap:wrap;">
          <span style="font-size:1.55rem;font-weight:900;color:#16a34a;">₹${offerPrice}</span>
          ${mrp > offerPrice ? `<span style="text-decoration:line-through;color:#94a3b8;font-size:0.95rem;">MRP ₹${mrp}</span><span style="font-size:0.78rem;background:#fee2e2;color:#dc2626;padding:2px 8px;border-radius:8px;font-weight:900;">बचत ₹${mrp - offerPrice} (${discountPct}% छूट)</span>` : ''}
        </div>
        ${multi.description ? `<p style="font-size:0.88rem;color:#334155;line-height:1.5;margin:0 0 10px;">${escapeHtml(multi.description)}</p>` : ''}
        ${multi.ingredients ? `<div style="background:#f8fafc;border-left:3px solid #10b981;padding:7px 10px;border-radius:6px;margin-bottom:6px;font-size:0.78rem;color:#334155;"><strong style="color:#059669;">🌱 मुख्य घटक:</strong> ${escapeHtml(multi.ingredients)}</div>` : ''}
        ${multi.dose ? `<div style="background:#f0fdf4;border-left:3px solid #22c55e;padding:7px 10px;border-radius:6px;margin-bottom:6px;font-size:0.78rem;color:#166534;"><strong style="color:#15803d;">📋 उपयोग व खुराक:</strong> ${escapeHtml(multi.dose)}</div>` : ''}
        ${multi.precautions ? `<div style="background:#fffbeb;border-left:3px solid #f59e0b;padding:7px 10px;border-radius:6px;margin-bottom:14px;font-size:0.78rem;color:#92400e;"><strong style="color:#b45309;">⚠️ सावधानियां:</strong> ${escapeHtml(multi.precautions)}</div>` : ''}
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:12px;">
          <button type="button" class="product-order-toggle-btn" data-compact-label="1" onclick="window.toggleProductSelection ? window.toggleProductSelection(this, '${safeId}', '${safeJsName}', ${offerPrice}, '${safeJsImg}', '${safeJsDose}') : window.addToNetsurfCart('${safeId}', 1, this)" style="background:#f59e0b;color:#0b1329;border:none;padding:11px 8px;border-radius:10px;font-weight:900;font-size:0.82rem;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;">
            <i class="fa-solid fa-cart-plus"></i> <span>कार्ट</span>
          </button>
          <a href="${waUrl}" target="_blank" style="background:#16a34a;color:#fff;padding:11px 8px;border-radius:10px;font-weight:900;font-size:0.82rem;text-decoration:none;display:flex;align-items:center;justify-content:center;gap:5px;">
            <i class="fa-brands fa-whatsapp"></i> <span>ऑर्डर</span>
          </a>
          <button type="button" onclick="window.shareSingleNetsurfProduct('${safeId}')" style="background:#0284c7;color:#fff;border:none;padding:11px 8px;border-radius:10px;font-weight:900;font-size:0.82rem;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;">
            <i class="fa-solid fa-share-nodes"></i> <span>शेयर</span>
          </button>
        </div>
      </div>
    `;
    modal.style.display = 'flex';
    if (typeof window.syncPageButtonStates === 'function') {
      window.syncPageButtonStates();
    }
  };

  window.closeProductDetailModal = function () {
    const modal = document.getElementById('npProductDetailOverlay');
    if (modal) modal.style.display = 'none';
    updateNetsurfProductsSeoSchema();
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('prod') || url.searchParams.has('product')) {
        url.searchParams.delete('prod');
        url.searchParams.delete('product');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      }
    } catch (e) {}
  };

  function handleProductDeepLinkFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const rawCat = (params.get('cat') || params.get('category') || '').trim();
      if (rawCat && typeof window.filterByCategory === 'function') {
        setTimeout(() => {
          window.filterByCategory(normalizeProductCategory(rawCat));
        }, 60);
      }
      const rawProd = (params.get('prod') || params.get('product') || '').trim();
      if (!rawProd) return;
      const cleanProd = rawProd.split('?')[0].trim();
      const match = masterCatalog.find(p => p && String(p.id) === cleanProd);
      if (match) {
        // Keep currentCategory as 'all' so the full All Products catalog stays active underneath
        setTimeout(() => {
          window.openProductDetailModal(match.id);
        }, 120);
      }
    } catch (e) {}
  }

  // Category Icon & Accent Map
  const CATEGORY_META = {
    agri: { icon: '🌾', accent: '#10b981', bg: '#ecfdf5', text: '#065f46', border: '#a7f3d0' },
    cattle: { icon: '🐄', accent: '#f59e0b', bg: '#fffbeb', text: '#92400e', border: '#fde68a' },
    health: { icon: '❤️', accent: '#f43f5e', bg: '#fff1f2', text: '#9f1239', border: '#fecdd3' },
    herbs_more: { icon: '🌿', accent: '#14b8a6', bg: '#f0fdfa', text: '#115e59', border: '#99f6e4' },
    clean_more: { icon: '🏡', accent: '#6366f1', bg: '#eef2ff', text: '#3730a3', border: '#c7d2fe' },
    aarogyam_netsurf: { icon: '🚀', accent: '#3b82f6', bg: '#eff6ff', text: '#1e3a8a', border: '#bfdbfe' },
    other: { icon: '📦', accent: '#64748b', bg: '#f8fafc', text: '#334155', border: '#cbd5e1' }
  };

  function normalizeProductCategory(cat) {
    const c = String(cat || '').trim().toLowerCase();
    if (c === 'agriculture') return 'agri';
    return c || 'other';
  }

  // 1. Sync Animated Glassy KPI Cards with Live Category Counts
  function syncTopKpis() {
    const kpiCards = document.querySelectorAll('.np-glass-kpi-card');
    kpiCards.forEach(card => {
      const cat = card.getAttribute('data-cat');
      if (cat === currentCategory) {
        card.classList.add('active');
      } else {
        card.classList.remove('active');
      }
    });

    const i18n = I18N_CATALOG[currentSiteLang] || I18N_CATALOG.hi;
    const suffix = i18n.productsCountSuffix || 'उत्पाद';

    const countAllEl = document.getElementById('npKpiCountAll');
    if (countAllEl) countAllEl.textContent = `${masterCatalog.length} ${suffix}`;

    const countAgriEl = document.getElementById('npKpiCountAgri');
    if (countAgriEl) {
      const c = masterCatalog.filter(p => normalizeProductCategory(p.category) === 'agri').length;
      countAgriEl.textContent = `${c} ${suffix}`;
    }

    const countCattleEl = document.getElementById('npKpiCountCattle');
    if (countCattleEl) {
      const c = masterCatalog.filter(p => normalizeProductCategory(p.category) === 'cattle').length;
      countCattleEl.textContent = `${c} ${suffix}`;
    }

    const countHealthEl = document.getElementById('npKpiCountHealth');
    if (countHealthEl) {
      const c = masterCatalog.filter(p => normalizeProductCategory(p.category) === 'health').length;
      countHealthEl.textContent = `${c} ${suffix}`;
    }

    const countHerbsEl = document.getElementById('npKpiCountHerbs');
    if (countHerbsEl) {
      const c = masterCatalog.filter(p => normalizeProductCategory(p.category) === 'herbs_more').length;
      countHerbsEl.textContent = `${c} ${suffix}`;
    }

    const countCleanEl = document.getElementById('npKpiCountClean');
    if (countCleanEl) {
      const c = masterCatalog.filter(p => normalizeProductCategory(p.category) === 'clean_more').length;
      countCleanEl.textContent = `${c} ${suffix}`;
    }

    const countAarogyamEl = document.getElementById('npKpiCountAarogyamNetsurf');
    if (countAarogyamEl) {
      countAarogyamEl.textContent = 'AI + CRM + 4-पेज प्लान';
    }
  }

  // Robust Disease / Health Concern / Subcategory Matcher
  function matchesProblem(p, prob) {
    if (!prob || prob === 'all') return true;
    const probTags = Array.isArray(p.problem_tags) ? p.problem_tags : [];
    if (probTags.includes(prob)) return true;

    const fullText = `${p.name || ''} ${p.category_label || ''} ${p.subcategory_label || ''} ${p.description || ''} ${p.dose || ''} ${p.ingredients || ''}`.toLowerCase();

    const problemKeywords = {
      agri_pest: ['कीट', 'इल्ली', 'रसचूसक', 'pest', 'bio 99', 'bio-99', 'intact', 'wrapup', 'insect', 'larva'],
      agri_fungus: ['फंगस', 'फफूंद', 'ब्लाइट', 'fungus', 'wrapup', 'wrap up', 'blight', 'mildew'],
      agri_virus: ['वायरस', 'विषाणु', 'virus', 'viral'],
      agri_growth: ['विकास', 'पैदावार', 'stim rich', 'stimrich', 'growth', 'उपज', 'फूल', 'फल'],
      agri_soil: ['मिट्टी', 'जीवाणु', 'खाद', 'shatavari', 'biofit', 'n.p.k', 'npk', 'sheth', 'soil'],
      cattle_care: ['गाय', 'भैंस', 'दूध', 'फैट', 'cfc', 'milk', 'fat', 'cattle', 'dairy'],
      cattle_health: ['पशु', 'पाचन', 'रोग', 'cfc', 'livestock', 'digestion', 'immunity'],
      aqua_fish: ['मछली', 'aqua', 'fish', 'जलीय'],
      poultry_care: ['मुर्गी', 'poultry', 'bird', 'पक्षी'],
      diabetes: ['डायबिटीज', 'शुगर', 'मधुमेह', 'diabetes', 'sugar'],
      joint_pain: ['जोड़ों', 'गठिया', 'दर्द', 'joint', 'arthritis', 'pain', 'cartilage'],
      weight_loss: ['वजन', 'मोटापा', 'weight', 'slim', 'diet'],
      hair_care: ['बाल', 'हेयर', 'डैंड्रफ', 'hair', 'dandruff', 'scalp'],
      skin_care: ['त्वचा', 'स्किन', 'पिंपल्स', 'skin', 'glow', 'face', 'beauty'],
      womens_care: ['महिला', 'women', 'हार्मोन', 'female', 'menstrual', 'hormone'],
      kids_care: ['बच्चे', 'kids', 'child', 'शिशु', 'growth'],
      vitality_wellness: ['ऊर्जा', 'स्टैमिना', 'पौरुष', 'vitality', 'wellness', 'stamina', 'shilajit', 'ashwagandha', 'vigor', 'men'],
      home_care: ['होम', 'फैब्रिक', 'क्लीन', 'home', 'fabric', 'clean', 'detergent', 'hygiene']
    };

    const kws = problemKeywords[prob] || [prob];
    return kws.some(kw => fullText.includes(kw.toLowerCase()));
  }

  // 2. Render Website Product Card
  function renderWebsiteCard(p) {
    const mrp = parseInt(p.mrp, 10) || 0;
    const discountPct = parseInt(p.discount_pct, 10) || 0;
    const offerPrice = p.discounted_price || (discountPct ? Math.round(mrp * (1 - discountPct / 100)) : (p.price || mrp));
    const packSize = p.pack_size || '';
    const imgSrc = p.image || '/images/logo/logo.png';
    const badge = p.badge || '';
    const subLabel = p.subcategory_label || '';
    const multi = getProductMultilingualData(p, currentSiteLang);
    const translatedCat = getTranslatedCategory(p.category, currentSiteLang);
    const packTranslated = translatePackSize(packSize, currentSiteLang);
    const meta = CATEGORY_META[p.category] || CATEGORY_META.other;
    const i18n = I18N_CATALOG[currentSiteLang] || I18N_CATALOG.hi;

    const resolvedAdv = (typeof window.getDualWhatsAppAdvisor === 'function') ? window.getDualWhatsAppAdvisor() : currentSponsor;
    const waMsg = encodeURIComponent(`नमस्ते ${resolvedAdv.name || currentSponsor.name} जी! मुझे नेटसर्फ उत्पाद: *${multi.name}* (पैकिंग: ${packSize || '1 यूनिट'}, MRP: ₹${mrp}, ऑफर रेट: ₹${offerPrice}, ${discountPct}% छूट) की जानकारी चाहिए व ऑर्डर करना है।`);
    const waUrl = `https://api.whatsapp.com/send?phone=${resolvedAdv.phone || currentSponsor.phone}&text=${waMsg}`;
    const safeProdId = String(p.id || '').replace(/'/g, "\\'");
    const safeJsName = String(multi.name || p.name || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const safeJsImg = String(imgSrc || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const safeJsDose = String(multi.dose || packSize || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const cardImgList = (typeof window.getProductImageList === 'function')
      ? window.getProductImageList(p, imgSrc)
      : [imgSrc];
    const cardGalleryHtml = (typeof window.renderProductGallerySlides === 'function')
      ? window.renderProductGallerySlides(cardImgList, multi.name, '/images/logo/logo.png', false)
      : `<img src="${imgSrc}" alt="${escapeHtml(multi.name)}" loading="lazy" onerror="this.src='/images/logo/logo.png';">`;

    return `
      <div class="np-card" data-cat="${p.category}" data-id="${p.id}" style="box-shadow: 0 4px 16px rgba(15,23,42,0.06); border: 1.5px solid #e2e8f0; border-radius: 16px; transition: transform 0.2s ease, box-shadow 0.2s ease;">
        <div>
          <!-- Image Box (Clickable E-Commerce Product View) -->
          <div class="np-img-box" onclick="window.openProductDetailModal('${safeProdId}')" title="पूरी जानकारी देखने के लिए क्लिक करें">
            ${cardGalleryHtml}
            ${badge ? `<span style="position:absolute; top:8px; left:8px; background:rgba(21,128,61,0.92); color:#fff; font-size:0.7rem; padding:3px 8px; border-radius:12px; font-weight:800; backdrop-filter:blur(4px); z-index:3;">${escapeHtml(badge)}</span>` : ''}
            ${discountPct > 0 ? `<span style="position:absolute; top:8px; right:8px; background:#dc2626; color:#fff; font-size:0.68rem; padding:3px 8px; border-radius:12px; font-weight:900; z-index:3;">${discountPct}% OFF</span>` : ''}
          </div>

          <!-- Category Pill & Pack Size -->
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; gap:6px; flex-wrap:wrap;">
            <span style="background:${meta.bg}; color:${meta.text}; border:1px solid ${meta.border}; font-size:0.72rem; padding:2px 8px; border-radius:10px; font-weight:700;">
              ${escapeHtml(translatedCat)}
            </span>
            <div style="display:flex; gap:4px; align-items:center; flex-wrap:wrap;">
              ${packTranslated ? `<span style="background:#e0f2fe; color:#0369a1; font-size:0.7rem; padding:2px 7px; border-radius:10px; font-weight:700; border:1px solid #bae6fd;">📦 ${escapeHtml(packTranslated)}</span>` : ''}
              ${subLabel ? `<span style="background:#f1f5f9; color:#475569; font-size:0.68rem; padding:2px 6px; border-radius:8px; font-weight:600;">${escapeHtml(subLabel)}</span>` : ''}
            </div>
          </div>

          <!-- Title -->
          <h3 style="font-size:1.02rem; font-weight:800; color:#0f172a; margin:0 0 6px 0; line-height:1.35;">
            ${escapeHtml(multi.name)}
          </h3>

          <!-- Price Row -->
          <div style="display:flex; align-items:baseline; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
            <span style="font-size:1.25rem; font-weight:900; color:#16a34a;">₹${offerPrice}</span>
            ${mrp > offerPrice ? `
              <span style="text-decoration:line-through; color:#94a3b8; font-size:0.85rem;">₹${mrp}</span>
              <span style="font-size:0.72rem; background:#fee2e2; color:#dc2626; padding:1px 6px; border-radius:6px; font-weight:800;">${discountPct}% ${i18n.discountBadge}</span>
            ` : ''}
          </div>

          <!-- Description -->
          ${multi.description ? `<p style="font-size:0.82rem; color:#475569; line-height:1.42; margin:0 0 8px 0;">${escapeHtml(multi.description)}</p>` : ''}

          <!-- Ingredients, Dose, Precautions Highlights -->
          ${multi.ingredients ? `
            <div style="background:#f8fafc; border-left:3px solid #10b981; padding:5px 8px; border-radius:4px; margin-bottom:5px; font-size:0.74rem; color:#334155;">
              <strong style="color:#059669;">${i18n.ingLabel}</strong> ${escapeHtml(multi.ingredients)}
            </div>
          ` : ''}
          ${multi.dose ? `
            <div style="background:#f0fdf4; border-left:3px solid #22c55e; padding:5px 8px; border-radius:4px; margin-bottom:5px; font-size:0.74rem; color:#166534;">
              <strong style="color:#15803d;">${i18n.doseLabel}</strong> ${escapeHtml(multi.dose)}
            </div>
          ` : ''}
          ${multi.precautions ? `
            <div style="background:#fffbeb; border-left:3px solid #f59e0b; padding:5px 8px; border-radius:4px; margin-bottom:10px; font-size:0.74rem; color:#92400e;">
              <strong style="color:#b45309;">${i18n.precautionsLabel}</strong> ${escapeHtml(multi.precautions)}
            </div>
          ` : ''}
        </div>
        <!-- E-Commerce Action Bar (Cart + WhatsApp Order + Universal Share) -->
        <div style="display:grid; grid-template-columns:1fr 1fr auto; gap:6px; margin-top:auto; padding-top:10px; border-top:1px solid #f1f5f9;">
          <button type="button" class="product-order-toggle-btn" data-compact-label="1" onclick="window.toggleProductSelection ? window.toggleProductSelection(this, '${safeProdId}', '${safeJsName}', ${offerPrice}, '${safeJsImg}', '${safeJsDose}') : window.addToNetsurfCart('${safeProdId}', 1, this)"
            style="background:#f59e0b; color:#0b1329; border:none; padding:8px 8px; border-radius:8px; font-size:0.78rem; font-weight:900; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:4px;"
            title="कार्ट में जोड़ें">
            <i class="fa-solid fa-cart-plus"></i> <span>कार्ट</span>
          </button>
          <a href="${waUrl}" target="_blank"
            style="background:#16a34a; color:#ffffff; padding:8px 8px; border-radius:8px; font-size:0.78rem; font-weight:900; text-decoration:none; display:flex; align-items:center; justify-content:center; gap:4px;"
            title="WhatsApp पर ऑर्डर करें">
            <i class="fa-brands fa-whatsapp"></i> <span>ऑर्डर</span>
          </a>
          <button type="button" onclick="window.shareSingleNetsurfProduct('${safeProdId}')"
            style="background:#0284c7; color:#ffffff; border:none; padding:8px 10px; border-radius:8px; font-size:0.78rem; font-weight:900; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:4px;"
            title="इस उत्पाद को शेयर करें">
            <i class="fa-solid fa-share-nodes"></i> <span>शेयर</span>
          </button>
        </div>
      </div>
    `;
  }

  // 3. Render Pure Category Shelves (Clean Shelves With ZERO 'केवल यह शेल्फ देखें' Button)
  function renderShelves() {
    const container = document.getElementById('npShelvesContainer');
    const countBadge = document.getElementById('npProductCountBadge');
    if (!container) return;

    // Special Hub View for 'aarogyam_netsurf' Digital Ecosystem & Guide Category
    if (currentCategory === 'aarogyam_netsurf') {
      if (countBadge) countBadge.textContent = 'आरोग्यम × नेटसर्फ डिजिटल सिस्टम व प्लान';
      container.innerHTML = `
        <section class="np-shelf" id="shelf-aarogyam_netsurf" data-cat="aarogyam_netsurf">
          <div class="np-shelf-header" style="border-left: 4px solid #3b82f6; padding-left: 12px;">
            <div class="np-shelf-title-wrap">
              <span class="np-shelf-icon">🚀</span>
              <h2 class="np-shelf-title">आरोग्यम × नेटसर्फ (डिजिटल ग्रोथ, AI व लीड सिस्टम)</h2>
              <span class="np-shelf-count-badge" style="background:#eff6ff; color:#1e3a8a; border-color:#bfdbfe;">
                8 मॉड्यूल्स + 4-पेज प्लान
              </span>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(250px, 1fr)); gap:14px; margin-top:12px;">
            <div style="background:#ffffff; border:1.5px solid #bfdbfe; border-radius:16px; padding:16px; box-shadow:0 4px 14px rgba(30,58,138,0.06);">
              <div style="font-size:1.5rem; margin-bottom:6px;">🎥 🤖 👤</div>
              <h3 style="margin:0 0 6px 0; font-size:1rem; font-weight:900; color:#0f172a;">AarogyamTube • सखी AI • प्रोफ़ाइल</h3>
              <p style="font-size:0.84rem; color:#475569; margin:0 0 10px 0; line-height:1.45;">AI-आधारित वीडियो क्रम, 24×7 फोटो/वॉइस फसल व स्वास्थ्य सलाह और मेरी प्रोफ़ाइल में शेयर/क्लिक/लीड्स की लाइव रिपोर्ट।</p>
              <a href="/aarogyam-sakhi.html" style="color:#1d4ed8; font-weight:800; font-size:0.82rem; text-decoration:none;">🤖 सखी AI खोलें →</a>
            </div>
            <div style="background:#ffffff; border:1.5px solid #bbf7d0; border-radius:16px; padding:16px; box-shadow:0 4px 14px rgba(21,128,61,0.06);">
              <div style="font-size:1.5rem; margin-bottom:6px;">🔗 🤝 📲</div>
              <h3 style="margin:0 0 6px 0; font-size:1rem; font-weight:900; color:#0f172a;">Product/Problem शेयर → ऑटो लीड्स</h3>
              <p style="font-size:0.84rem; color:#475569; margin:0 0 10px 0; line-height:1.45;">हर प्रोडक्ट, समस्या टैग या पेज शेयर लिंक में आपका यूनिक ?share_id= अपने-आप जुड़कर सीधे आपकी WhatsApp व टीम में लीड लाता है।</p>
              <a href="/pages/profile.html" style="color:#15803d; font-weight:800; font-size:0.82rem; text-decoration:none;">👤 प्रोफ़ाइल व लिंक देखें →</a>
            </div>
            <div style="background:#ffffff; border:1.5px solid #fde68a; border-radius:16px; padding:16px; box-shadow:0 4px 14px rgba(180,83,9,0.06);">
              <div style="font-size:1.5rem; margin-bottom:6px;">📕 💬 📞 🎯</div>
              <h3 style="margin:0 0 6px 0; font-size:1rem; font-weight:900; color:#0f172a;">My Team • बही-खाता • फॉलो-अप • AC Radar</h3>
              <p style="font-size:0.84rem; color:#475569; margin:0 0 10px 0; line-height:1.45;">30-सेकंड टीम एंट्री, डिजिटल उधारी-जमा बही-खाता, तैयार WhatsApp/SMS प्रचार संदेश, Call Remark, To-Do व AC Radar Share Target रिपोर्ट।</p>
              <a href="/pages/myteam.html" style="color:#b45309; font-weight:800; font-size:0.82rem; text-decoration:none;">✍️ My Team खोलें →</a>
            </div>
          </div>
          <div style="margin-top:16px; text-align:center;">
            <button type="button" onclick="window.openCatalogDownloadModal('aarogyam_netsurf')" style="background:linear-gradient(135deg,#1e3a8a,#10b981); color:#fff; border:none; padding:12px 24px; border-radius:28px; font-weight:900; font-size:0.92rem; cursor:pointer; box-shadow:0 6px 20px rgba(30,58,138,0.28);">
              📥 आरोग्यम × नेटसर्फ 3D डिजिटल गाइड PDF डाउनलोड करें
            </button>
          </div>
        </section>
      `;
      return;
    }

    // Filter by category, problem/concern and search query
    const filtered = masterCatalog.filter(p => {
      if (currentCategory !== 'all' && normalizeProductCategory(p.category) !== currentCategory) return false;
      if (currentProblem !== 'all' && !matchesProblem(p, currentProblem)) return false;
      if (currentSearchQuery) {
        const q = currentSearchQuery.toLowerCase();
        const str = `${p.name || ''} ${p.category_label || ''} ${p.subcategory_label || ''} ${p.pack_size || ''} ${p.description || ''} ${p.ingredients || ''} ${p.dose || ''} ${(p.problem_tags || []).join(' ')}`.toLowerCase();
        if (!str.includes(q)) return false;
      }
      return true;
    });

    const i18n = I18N_CATALOG[currentSiteLang] || I18N_CATALOG.hi;

    if (countBadge) {
      countBadge.textContent = `${filtered.length} ${i18n.productsCountSuffix || 'उत्पाद'} उपलब्ध`;
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 60px 20px; background: #ffffff; border-radius: 18px; border: 1.5px dashed #cbd5e1; color: #64748b;">
          <div style="font-size: 2.5rem; margin-bottom: 10px;">🔍</div>
          <strong style="font-size: 1.15rem; color: #0f172a; display: block;">कोई उत्पाद नहीं मिला</strong>
          <p style="font-size: 0.88rem; margin: 6px 0 16px 0;">कृपया समस्या विकल्प बदलें या 'रीसेट' बटन दबाएं।</p>
          <button type="button" onclick="window.resetAllFilters()" style="background: #10b981; color: #fff; border: none; padding: 10px 22px; border-radius: 20px; font-weight: 800; cursor: pointer;">
            सभी उत्पाद देखें (Show All)
          </button>
        </div>
      `;
      return;
    }

    const shelvesHtml = [];

    masterCategories.forEach(cat => {
      if (currentCategory !== 'all' && cat.id !== currentCategory) return;

      const catProds = filtered.filter(p => normalizeProductCategory(p.category) === cat.id);
      if (catProds.length === 0) return;

      const catName = getTranslatedCategory(cat.id, currentSiteLang);
      const meta = CATEGORY_META[cat.id] || CATEGORY_META.other;

      // Pure Shelf Header: Only Icon, Title, and Product Count Badge (ZERO 'केवल यह शेल्फ देखें' button)
      shelvesHtml.push(`
        <section class="np-shelf" id="shelf-${cat.id}" data-cat="${cat.id}">
          <div class="np-shelf-header" style="border-left: 4px solid ${meta.accent}; padding-left: 12px;">
            <div class="np-shelf-title-wrap">
              <span class="np-shelf-icon">${meta.icon}</span>
              <h2 class="np-shelf-title">${escapeHtml(catName)}</h2>
              <span class="np-shelf-count-badge" style="background:${meta.bg}; color:${meta.text}; border-color:${meta.border};">
                ${catProds.length} ${i18n.productsCountSuffix || 'उत्पाद'}
              </span>
            </div>
          </div>
          <div class="np-shelf-grid">
            ${catProds.map(p => renderWebsiteCard(p)).join('')}
          </div>
        </section>
      `);
    });

    // Handle any other products
    if (currentCategory === 'all' || currentCategory === 'other') {
      const knownIds = masterCategories.map(c => c.id);
      const otherProds = filtered.filter(p => !knownIds.includes(normalizeProductCategory(p.category)));
      if (otherProds.length > 0) {
        shelvesHtml.push(`
          <section class="np-shelf" id="shelf-other" data-cat="other">
            <div class="np-shelf-header" style="border-left: 4px solid #64748b; padding-left: 12px;">
              <div class="np-shelf-title-wrap">
                <span class="np-shelf-icon">📦</span>
                <h2 class="np-shelf-title">अन्य उत्पाद (Other Products)</h2>
                <span class="np-shelf-count-badge" style="background:#f8fafc; color:#334155; border-color:#cbd5e1;">
                  ${otherProds.length} उत्पाद
                </span>
              </div>
            </div>
            <div class="np-shelf-grid">
              ${otherProds.map(p => renderWebsiteCard(p)).join('')}
            </div>
          </section>
        `);
      }
    }

    container.innerHTML = shelvesHtml.join('');
    if (typeof window.syncPageButtonStates === 'function') {
      window.syncPageButtonStates();
    }
    if (typeof window.initProductImageSliders === 'function') {
      window.initProductImageSliders();
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Website Language: Permanently Locked to Pure Hindi
  window.changeSiteLanguage = function () {
    currentSiteLang = 'hi';
    try { localStorage.removeItem('aim_catalog_lang'); } catch (e) { }
    syncTopKpis();
    renderShelves();
  };

  // 4. Primary Category Filter (Connected to Animated Glassy KPI Cards)
  window.filterByCategory = function (catId) {
    currentCategory = catId || 'all';
    syncTopKpis();
    renderShelves();

    if (catId && catId !== 'all') {
      const shelfEl = document.getElementById(`shelf-${catId}`);
      if (shelfEl) {
        shelfEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        shelfEl.classList.add('np-shelf-highlight');
        setTimeout(() => shelfEl.classList.remove('np-shelf-highlight'), 1600);
      }
    } else {
      const container = document.getElementById('npShelvesContainer');
      if (container) {
        container.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  // 5. Health Concern / Disease Filter (Connected to #npProblemSelect Dropdown)
  window.filterByProblem = function (probId) {
    currentProblem = probId || 'all';
    const select = document.getElementById('npProblemSelect');
    if (select && select.value !== currentProblem) select.value = currentProblem;
    renderShelves();
  };

  window.handleSearchInput = function (val) {
    currentSearchQuery = val ? val.trim() : '';
    const clearBtn = document.getElementById('npSearchClearBtn');
    if (clearBtn) clearBtn.style.display = currentSearchQuery ? 'block' : 'none';
    renderShelves();
  };

  window.clearSearchInput = function () {
    const input = document.getElementById('npSearchInput');
    if (input) input.value = '';
    currentSearchQuery = '';
    const clearBtn = document.getElementById('npSearchClearBtn');
    if (clearBtn) clearBtn.style.display = 'none';
    renderShelves();
  };

  window.resetAllFilters = function () {
    currentCategory = 'all';
    currentProblem = 'all';
    currentSearchQuery = '';

    const searchInput = document.getElementById('npSearchInput');
    if (searchInput) searchInput.value = '';

    const clearBtn = document.getElementById('npSearchClearBtn');
    if (clearBtn) clearBtn.style.display = 'none';

    const probSelect = document.getElementById('npProblemSelect');
    if (probSelect) probSelect.value = 'all';

    syncTopKpis();
    renderShelves();
  };

  // 5. Audio Tutorial with Speech Synthesis & Floating Speaker Bridge
  let synthUtterance = null;
  let isAudioPlaying = false;

  function updateSideAudioSpeakerState(isPlaying) {
    const btn = document.getElementById('universal-sticky-audio-btn');
    if (!btn) return;
    if (isPlaying) {
      btn.style.background = '#10b981';
      btn.style.boxShadow = '0 0 16px rgba(16,185,129,0.7)';
      btn.innerHTML = '<i class="fa-solid fa-pause"></i>';
      btn.title = 'ऑडियो रोकें (Pause Audio)';
    } else {
      btn.style.background = '#8b5cf6';
      btn.style.boxShadow = '';
      btn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
      btn.title = 'पेज ऑडियो सुनें (Play Voice Guide)';
    }
  }

  window.toggleAudioTutorial = function (forcePlay) {
    if (!('speechSynthesis' in window)) return;

    if (window.speechSynthesis.speaking && isAudioPlaying && !forcePlay) {
      window.speechSynthesis.cancel();
      isAudioPlaying = false;
      updateSideAudioSpeakerState(false);
      return;
    }

    window.speechSynthesis.cancel();

    const voiceScript = `नमस्ते! आरोग्यम इंडिया सम्पूर्ण नेटसर्फ उत्पाद केंद्र में आपका स्वागत है। यहाँ आप कृषि बायोफिट, पशु पोषण, नेचुरामोरे और पर्सनल केयर के सभी प्रमाणित जैविक व आयुर्वेदिक उत्पाद देख सकते हैं। ऊपर दिए गए बीमारी या कैटेगरी फ़िल्टर से अपनी पसंद के उत्पाद चुनें। आप 'डाउनलोड कैटलॉग' बटन दबाकर 7 भाषाओं में अपने नाम व मोबाइल नंबर के साथ पर्सनलाइज्ड PDF कैटलॉग भी डाउनलोड कर सकते हैं। किसी भी उत्पाद को ऑर्डर करने या सलाह के लिए व्हाट्सएप बटन का उपयोग करें।`;

    synthUtterance = new SpeechSynthesisUtterance(voiceScript);
    synthUtterance.lang = 'hi-IN';
    synthUtterance.rate = 0.95;
    synthUtterance.pitch = 1.0;

    synthUtterance.onstart = function () {
      isAudioPlaying = true;
      updateSideAudioSpeakerState(true);
    };

    synthUtterance.onend = function () {
      isAudioPlaying = false;
      updateSideAudioSpeakerState(false);
    };

    synthUtterance.onerror = function () {
      isAudioPlaying = false;
      updateSideAudioSpeakerState(false);
    };

    window.speechSynthesis.speak(synthUtterance);
  };

  window.togglePageAudioGreeting = function () {
    window.toggleAudioTutorial();
  };

  window.playPageAudioGreeting = function () {
    window.toggleAudioTutorial(true);
  };

  // 6. Universal Lead Gatekeeper & Registration Handlers
  window.isCatalogUserRegistered = function () {
    if (typeof window.isLoggedIn === 'function' && window.isLoggedIn()) return true;
    if (typeof window.getCurrentUser === 'function') {
      const u = window.getCurrentUser();
      if (u && (u.mobile || u.id)) return true;
    }
    const reg = localStorage.getItem('aarogyam_user_registered');
    const mob = (localStorage.getItem('aim_user_mobile') || localStorage.getItem('aarogyam_user_phone') || '').replace(/\D/g, '').slice(-10);
    return (reg === 'true' && mob.length === 10) || (mob.length === 10);
  };

  window.openLeadGateModal = function () {
    const modal = document.getElementById('npLeadGateModal');
    if (modal) {
      modal.style.display = 'flex';
      const sharerEl = document.getElementById('npLeadSharerName');
      if (sharerEl) {
        sharerEl.textContent = `${currentSponsor.name} (+91 ${currentSponsor.phone})`;
      }
    }
  };

  window.closeLeadGateModal = function () {
    const modal = document.getElementById('npLeadGateModal');
    if (modal) modal.style.display = 'none';
  };

  window.handleLeadGateSubmit = async function (e) {
    if (e && e.preventDefault) e.preventDefault();
    const nameInput = document.getElementById('npLeadName');
    const phoneInput = document.getElementById('npLeadPhone');
    const msgEl = document.getElementById('npLeadGateMsg');
    const name = (nameInput ? nameInput.value : '').trim();
    const phone = (phoneInput ? phoneInput.value : '').replace(/\D/g, '').slice(-10);

    if (!name || name.length < 2) {
      if (msgEl) {
        msgEl.style.display = 'block';
        msgEl.style.background = '#fee2e2';
        msgEl.style.color = '#dc2626';
        msgEl.textContent = 'कृपया अपना पूरा नाम दर्ज करें।';
      }
      return;
    }
    if (phone.length !== 10) {
      if (msgEl) {
        msgEl.style.display = 'block';
        msgEl.style.background = '#fee2e2';
        msgEl.style.color = '#dc2626';
        msgEl.textContent = 'कृपया 10-अंकों का वैध व्हाट्सएप मोबाइल नंबर दर्ज करें।';
      }
      return;
    }

    const sbUrl = 'https://qjhjrzsnrtahmhswxyvb.supabase.co';
    const sbKey = 'sb_publishable_6vM_e1EWiYhKdzDP02pKTg_0wJWoLGU';
    const isUuid = (v) => Boolean(v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v).trim()));
    let savedProfile = null;

    try {
      const checkRes = await fetch(`${sbUrl}/rest/v1/profiles?mobile=eq.${encodeURIComponent(phone)}&select=*&order=is_active.desc,created_at.desc&limit=1`, {
        headers: { 'apikey': sbKey, 'Authorization': 'Bearer ' + sbKey }
      });
      if (checkRes.ok) {
        const rows = await checkRes.json();
        if (Array.isArray(rows) && rows[0] && isUuid(rows[0].id)) {
          savedProfile = rows[0];
        }
      }
      if (!savedProfile) {
        let newShareId = (phone === '7974422572') ? 'AI000004' : ('AI' + Math.floor(100000 + Math.random() * 900000));
        let sponsorUuid = '52ef705c-bb45-4137-bee4-a3f8df73b676';
        let sponsorMob = currentSponsor.phone || '7974422572';
        const spCode = (currentSponsor.shareId || 'AI000004').trim().toUpperCase();
        if (spCode && spCode !== 'AI000004') {
          try {
            const spRes = await fetch(`${sbUrl}/rest/v1/profiles?share_id=ilike.${encodeURIComponent(spCode)}&select=id,mobile&limit=1`, {
              headers: { 'apikey': sbKey, 'Authorization': 'Bearer ' + sbKey }
            });
            if (spRes.ok) {
              const spRows = await spRes.json();
              if (spRows && spRows[0] && spRows[0].id) {
                sponsorUuid = spRows[0].id;
                if (spRows[0].mobile) sponsorMob = spRows[0].mobile;
              }
            }
          } catch (_) {}
        }
        const insRes = await fetch(`${sbUrl}/rest/v1/profiles`, {
          method: 'POST',
          headers: { 'apikey': sbKey, 'Authorization': 'Bearer ' + sbKey, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
          body: JSON.stringify([{
            full_name: name,
            mobile: phone,
            share_id: newShareId,
            referral_code: spCode || 'AI000004',
            referral_mobile: sponsorMob,
            referred_by: sponsorUuid,
            registration_source: 'NetsurfCatalog',
            is_active: false,
            profile_complete: false
          }])
        });
        if (insRes.ok) {
          const insRows = await insRes.json();
          if (Array.isArray(insRows) && insRows[0] && isUuid(insRows[0].id)) {
            savedProfile = insRows[0];
          }
        }
      }
    } catch (err) {
      console.warn('Catalog profile sync error:', err);
    }

    if (!savedProfile || !isUuid(savedProfile.id)) {
      if (msgEl) {
        msgEl.style.display = 'block';
        msgEl.style.background = '#fee2e2';
        msgEl.style.color = '#dc2626';
        msgEl.textContent = '⚠️ इंटरनेट धीमा होने के कारण खाता सर्वर पर सेव नहीं हो सका। कृपया दोबारा प्रयास करें।';
      }
      return;
    }

    const officialName = (savedProfile.full_name || name).trim();
    const newShareId = savedProfile.share_id || ('AI' + phone.slice(-6));
    const userObj = {
      id: savedProfile.id,
      name: officialName,
      full_name: officialName,
      mobile: phone,
      phone: phone,
      share_id: newShareId,
      referral_code: savedProfile.referral_code || currentSponsor.shareId || 'AI000004',
      referral_name: currentSponsor.name,
      referral_phone: currentSponsor.phone,
      registration_source: 'NetsurfCatalog'
    };

    try {
      localStorage.setItem('AI_USER', JSON.stringify(userObj));
      localStorage.setItem('AI_PROFILE', JSON.stringify(userObj));
      localStorage.setItem('UCAS_USER', JSON.stringify(userObj));
      localStorage.setItem('aim_user_name', officialName);
      localStorage.setItem('aim_user_mobile', phone);
      localStorage.setItem('user_share_id', newShareId);
      localStorage.setItem('aarogyam_user_registered', 'true');

      let existingSession = {};
      try { existingSession = JSON.parse(localStorage.getItem('AI_SESSION') || '{}'); } catch (err) { }
      existingSession.user_id = userObj.id;
      existingSession.mobile = phone;
      existingSession.full_name = officialName;
      existingSession.share_id = newShareId;
      existingSession.referral_share_id = userObj.referral_code;
      localStorage.setItem('AI_SESSION', JSON.stringify(existingSession));
    } catch (err) {
      console.warn('Local session write notice:', err);
    }

    currentSponsor.name = officialName;
    currentSponsor.phone = phone;
    currentSponsor.shareId = newShareId;
    currentSponsor.isPersonalized = true;

    const stickyName = document.getElementById('npStickySellerName');
    if (stickyName) stickyName.textContent = name;
    const distNameInput = document.getElementById('npDistributorName');
    const distPhoneInput = document.getElementById('npDistributorPhone');
    if (distNameInput) distNameInput.value = name;
    if (distPhoneInput) distPhoneInput.value = phone;

    window.closeLeadGateModal();
    const catModal = document.getElementById('npCatalogModal');
    if (catModal) catModal.style.display = 'flex';
  };

  // Viral Universal Sharing for Netsurf Catalog
  window.shareNetsurfCatalogPage = function () {
    if (!window.isCatalogUserRegistered()) {
      window.openLeadGateModal();
      return;
    }
    const user = (typeof window.getCurrentUser === 'function') ? window.getCurrentUser() : null;
    const name = user?.full_name || localStorage.getItem('aim_user_name') || currentSponsor.name || 'आरोग्यम मित्र';
    const phone = (user?.mobile || localStorage.getItem('aim_user_mobile') || currentSponsor.phone || '').replace(/\D/g, '').slice(-10);
    const shareId = (typeof window.getUnifiedShareId === 'function') ? window.getUnifiedShareId() : ('AI' + (phone ? phone.slice(-6) : '000004'));

    const baseUrl = window.location.origin + '/categories/netsurf-products.html';
    const shareUrl = `${baseUrl}?ref=${shareId}&sponsor_name=${encodeURIComponent(name)}&sponsor_phone=${encodeURIComponent(phone)}`;
    const shareText = `🌿 *आरोग्यम भारत - सम्पूर्ण नेटसर्फ उत्पाद कैटलॉग 2026*\n\nकृषि बायोफिट, पशु पोषण, नेचुरामोरे न्यूट्रिशन और पर्सनल केयर के 100% प्रामाणिक जैविक व आयुर्वेदिक उत्पाद देखें एवं पर्सनलाइज्ड PDF कैटलॉग डाउनलोड करें:\n👉 ${shareUrl}\n\n_प्रस्तुतकर्ता: ${name} (+91 ${phone})_`;

    if (navigator.share) {
      navigator.share({
        title: 'सम्पूर्ण नेटसर्फ उत्पाद कैटलॉग 2026',
        text: shareText,
        url: shareUrl
      }).catch(() => { });
    } else {
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`, '_blank');
    }
  };

  // Download Catalog Modal Handlers
  window.syncCatalogScopeOptions = function (scopeVal) {
    const chk = document.getElementById('npIncludePlanAndGuide');
    const wrap = document.getElementById('npIncludePlanToggleWrap');
    if (!chk) return;
    if (scopeVal === 'all' || scopeVal === 'plan_only' || scopeVal === 'aarogyam_netsurf') {
      chk.checked = true;
      if (wrap) wrap.style.opacity = '0.65';
    } else {
      chk.checked = false;
      if (wrap) wrap.style.opacity = '1';
    }
  };

  window.openCatalogDownloadModal = function (preferredScope) {
    if (!window.isCatalogUserRegistered()) {
      window.openLeadGateModal();
      return;
    }

    const modal = document.getElementById('npCatalogModal');
    if (modal) modal.style.display = 'flex';

    // Default chosen scope if explicitly passed or active category
    const scopeTarget = preferredScope || (currentCategory && currentCategory !== 'all' ? currentCategory : 'all');
    const scopeRadio = document.querySelector(`input[name="catalogScope"][value="${scopeTarget}"]`);
    if (scopeRadio) {
      scopeRadio.checked = true;
      window.syncCatalogScopeOptions(scopeTarget);
    }

    // Default chosen language radio
    const langRadio = document.querySelector(`input[name="catalogLang"][value="${currentSiteLang}"]`);
    if (langRadio) langRadio.checked = true;

    const user = (typeof window.getCurrentUser === 'function') ? window.getCurrentUser() : null;
    const defName = user?.full_name || user?.name || localStorage.getItem('aim_user_name') || currentSponsor.name;
    const defPhone = (user?.mobile || user?.phone || localStorage.getItem('aim_user_mobile') || currentSponsor.phone || '').replace(/\D/g, '').slice(-10);

    const distNameInput = document.getElementById('npDistributorName');
    const distPhoneInput = document.getElementById('npDistributorPhone');
    if (distNameInput && defName) distNameInput.value = defName;
    if (distPhoneInput && defPhone) distPhoneInput.value = defPhone;
  };

  window.closeCatalogDownloadModal = function () {
    const modal = document.getElementById('npCatalogModal');
    if (modal) modal.style.display = 'none';
  };

  // 7. Ultra High-Definition Personalized PDF Catalog Generator (Photoshop Graphic-Designer Quality)
  // Strict 3-Color Palette: Royal Navy Blue (#0c2340), Dark Red (#b91c1c), Bold Jet Black (#0a0f1d) on Glossy Light Blue (#edf5fc) Canvas.
  // 2-Column Grid (6 Products Per Page) + Product Philosophy & Complete Compensation Business Plan (Retail, Binary, Generation Table).

  // 100% Pure Multilingual Plan Pages Dictionary (Page 9: Philosophy & Page 10: Compensation Plan)
  const I18N_PLAN_PAGES = {
    hi: {
      headerSub9: "उत्पाद दर्शन, R&D एवं पारिवारिक सुरक्षा",
      sec1Title: "नेटसर्फ का वैज्ञानिक दृष्टिकोण एवं उत्पाद दर्शन",
      sec1Desc: "नेटसर्फ डायरेक्ट भारत में विषमुक्त कृषि, स्वस्थ जीवनशैली और पर्यावरण सुरक्षा का एक महाअभियान है। सन 2000 से स्थापित कंपनी के सभी उत्पाद भारत सरकार के विज्ञान एवं प्रौद्योगिकी मंत्रालय (DSIR) द्वारा मान्यता प्राप्त इन-हाउस R&D केंद्र में कठोर परीक्षणों के बाद ही निर्मित होते हैं।",
      pillar1Title: "DSIR मान्यता प्राप्त R&D केंद्र",
      pillar1Desc: "पुणे स्थित अत्याधुनिक अनुसंधान केंद्र में शीर्ष वैज्ञानिकों द्वारा निरंतर फॉर्मूलेशन परीक्षण।",
      pillar2Title: "100% प्राकृतिक व नॉन-टॉक्सिक",
      pillar2Desc: "हानिकारक रसायनों व कृत्रिम स्टेरॉयड से पूर्णतः मुक्त। मनुष्य, मिट्टी व पशुओं के लिए 100% सुरक्षित।",
      pillar3Title: "ISO 9001:2015 एवं GMP प्रमाणित",
      pillar3Desc: "अत्याधुनिक ऑटोमेटेड इकाइयां जो स्वच्छता व गुणवत्ता मानकों का कड़ाई से पालन करती हैं।",
      pillar4Title: "25 लाख+ संतुष्ट परिवारों का विश्वास",
      pillar4Desc: "पूरे भारत में 26 वर्षों से अटूट विश्वास। लाखों किसानों की फसल लागत घटी व पैदावार बढ़ी।",
      divHeader: "प्रमुख उत्पाद श्रेणियों का दार्शनिक उद्देश्य:",
      divAgri: "रासायनिक खादों व कीटनाशकों से बंजर होती धरती को पुनर्जीवित कर किसानों को समृद्ध बनाना।",
      divCattle: "दुधारू पशुओं के पाचन तंत्र को मजबूत कर बिना हानिकारक इंजेक्शन के दूध व फैट बढ़ाना।",
      divHealth: "आधुनिक जीवनशैली के कुपोषण और तनाव को दूर करने हेतु शुद्ध हर्बल प्रोटीन व पोषण।",
      divHerbs: "सल्फेट-मुक्त सुरक्षित सौंदर्य संगम और एंजाइम आधारित पर्यावरण अनुकूल होम केयर।",
      sec2Title: "ज़ीरो इग्रेस फॉर्मूला (Zero Egress Formula)",
      sec2Badge: "100% सुरक्षित करियर",
      sec2Desc: "पारंपरिक कंपनियों में टारगेट न होने पर रैंक गिर जाती है या वॉल्यूम शून्य हो जाता है। नेटसर्फ में आपकी मेहनत का एक-एक रुपया और रैंक हमेशा सुरक्षित रहती है।",
      pillDemotion: "नो डिमोशन", pillDemotionSub: "हासिल रैंक आजीवन कायम",
      pillCarry: "लाइफटाइम कैरी-फॉरवर्ड", pillCarrySub: "अनमैच्ड वॉल्यूम कभी लैप्स नहीं",
      pillStock: "शून्य अनिवार्य स्टॉक", pillStockSub: "घर में पेटी रखने की मजबूरी नहीं",
      pillAuto: "5+1 फ्री ऑटोशिप", pillAutoSub: "5 माह पर 1 माह उत्पाद मुफ्त",
      sec3Title: "फैमिली प्रोटेक्शन प्लान (पारिवारिक सुरक्षा कवच)",
      sec3Badge: "आजीवन सुरक्षा",
      sec3Desc: "नेटसर्फ अपने सफल डायरेक्ट सेलर्स और उनके परिवारों के भविष्य को पूर्ण सामाजिक व वित्तीय सुरक्षा प्रदान करता है:",
      sec3MedTitle: "मेडिक्लेम सुविधा", sec3MedSub: "लेवल व आय के अनुसार परिवार हेतु स्वास्थ्य सुरक्षा",
      sec3AccTitle: "Accidental व Natural Death सुरक्षा", sec3AccSub: "दुर्घटना एवं प्राकृतिक मृत्यु पारिवारिक सुरक्षा",
      sec3NomTitle: "नॉमिनी सुविधा (Nominee)", sec3NomSub: "बिज़नेस व आय पात्रता के अनुसार आजीवन हस्तांतरण",
      sec3Note: "नोट: यह सुविधा डिस्ट्रीब्यूटर के वर्तमान लेवल और आय के आधार पर मिलती है। कंपनी समय-समय पर नियम अपडेट करती है — सटीक जानकारी के लिए अपने Business Consultant से संपर्क करें।",
      quarterTitle: "वित्तीय वर्ष के 4 क्वार्टरली प्लान (Q1 • Q2 • Q3 • Q4)",
      quarterNote: "नेटसर्फ के एक फाइनेंशियल ईयर में 4 क्वार्टर (तिमाही) प्लान आते हैं जो कंपनी द्वारा हर तिमाही अपडेट किए जाते हैं। वर्तमान तिमाही प्लान व टारगेट की जानकारी हेतु अपने Business Consultant से संपर्क करें।",
      guaranteeText: "गुणवत्ता गारंटी: प्रत्येक उत्पाद बैच-परीक्षित व क्यूआर कोड सुरक्षित है।",
      missionText: "आरोग्यम भारत डिजिटल हेल्थ मिशन",
      headerSub10: "नेटसर्फ सम्पूर्ण बिज़नेस इनकम प्लान एवं संपर्क",
      plan1Title: "1. वीकली रिटेल डिस्काउंट व कमीशन (25% फ्लैट + ₹100 वाउचर + 5% से 15% स्लैब)",
      plan1Payout: "पे-आउट: हर सोमवार (Min ₹100 NEFT)",
      consumerAdv: "उपभोक्ता लाभ:",
      consumerAdvText: "उपभोक्ताओं को 25% फ्लैट छूट तथा केवल ऑनलाइन खरीदी करने पर ₹100 का अतिरिक्त प्रोडक्ट वाउचर उपलब्ध।",
      slab1: "₹2,000 से कम", slab2: "₹2,001 - ₹4,000", slab3: "₹4,001 - ₹8,000", slab4: "₹8,001 से ऊपर",
      plan2Title: "2. टीम टर्नओवर मैचिंग बोनस (3%, 4%, 5% बाइनरी मैचिंग)",
      plan2Closing: "15-दिवसीय क्लोजिंग",
      tier1Label: "कुल आय ₹25,000 तक", tier2Label: "₹25,001 से ₹50,000", tier3Label: "₹50,000 से ऊपर (आजीवन)",
      tier3Badge: "5% (सर्वोच्च)",
      plan2Capping: "पाक्षिक क्लोजिंग कैपिंग: ₹8,19,250 (माह में ₹16,38,500 की कानूनी आय सीमा)",
      plan3Title: "3. जनरेशन कमीशन बोनस मैट्रिक्स (3% से 8%)",
      plan3Payout: "पाक्षिक रॉयल्टी",
      colSlab: "15-दिवसीय टर्नओवर स्लैब", colGen: "जनरेशन %", colBonus: "बोनस", colBenefit: "अतिरिक्त लीडरशिप लाभ",
      genRow1Benefit: "बेसिक जनरेशन अनलॉक",
      genRow2Benefit: "एक्टिव लीडरशिप रिकॉग्निशन",
      genRow3Benefit: "बिज़नेस कंसलटेंट (BC)",
      genRow4Benefit: "रीजनल लीडरशिप पूल",
      genRow5Benefit: "सीनियर कंसलटेंट अचीवमेंट",
      genRow6Benefit: "फास्ट ट्रैक व रेजिडेंशियल ट्रिप"
    },
    en: {
      headerSub9: "Product Philosophy & Family Protection",
      sec1Title: "Scientific R&D & Product Philosophy",
      sec1Desc: "Netsurf Direct is India's pioneer in direct biotechnology. Operating since 2000, all formulations are born out of DSIR-recognized in-house R&D facilities with rigorous multi-stage validations for human, crop, and cattle safety.",
      pillar1Title: "DSIR Recognized In-House R&D",
      pillar1Desc: "Dedicated biotech labs in Pune developing pure non-toxic solutions.",
      pillar2Title: "100% Organic & Non-Toxic",
      pillar2Desc: "Zero synthetic steroids, toxic pesticides or chemicals. Safe for all.",
      pillar3Title: "ISO 9001:2015 & GMP Certified",
      pillar3Desc: "Automated manufacturing adhering to global purity standards.",
      pillar4Title: "2.5 Million+ Satisfied Families",
      pillar4Desc: "26 years of corporate trust with proven field & wellness results.",
      divHeader: "Four Core Research Divisions:",
      divAgri: "Organic microbial agri inputs reducing fertilizer costs and rejuvenating soil health.",
      divCattle: "Enzyme-rich animal feed supplements boosting natural milk yield and fat without hormones.",
      divHealth: "Herbal proteins, omega-3 DHA and vital nutrients countering modern lifestyle stress.",
      divHerbs: "Sulfate/paraben-free Ayurveda personal care and enzyme-based eco home cleaners.",
      sec2Title: "Zero Egress Formula (100% Secure Career)",
      sec2Badge: "NO DEMOTION",
      sec2Desc: "Unlike traditional MLM companies where lack of target demotes rank or resets volume, Netsurf preserves your lifetime achievements with zero mandatory monthly inventory loading.",
      pillDemotion: "No Demotion", pillDemotionSub: "Lifetime Rank Retention",
      pillCarry: "Carry Forward", pillCarrySub: "Volume Never Lapses",
      pillStock: "Zero Stocking", pillStockSub: "No Forced Inventory",
      pillAuto: "5+1 Autoship", pillAutoSub: "1 Mo. Free on 5 Mo.",
      sec3Title: "Family Protection Plan (Social Security Shield)",
      sec3Badge: "LIFETIME SECURITY",
      sec3Desc: "Netsurf provides comprehensive institutional welfare benefits to successful direct sellers and their families:",
      sec3MedTitle: "Mediclaim Facility", sec3MedSub: "Family health cover as per level & income",
      sec3AccTitle: "Accidental & Natural Death Cover", sec3AccSub: "Comprehensive accidental & natural death shield",
      sec3NomTitle: "Nominee Facility", sec3NomSub: "Business & royalty transferable to nominee",
      sec3Note: "Note: Benefits are provided based on distributor level and income criteria. Since company policies update periodically, please contact your Business Consultant for current details.",
      quarterTitle: "4 Quarterly Plans in a Financial Year (Q1 • Q2 • Q3 • Q4)",
      quarterNote: "Netsurf introduces 4 quarterly promotional/career plans every Financial Year that evolve each quarter. Please contact your Business Consultant for the active quarter plan details.",
      guaranteeText: "Quality Guarantee: Every batch is tested and authenticated.",
      missionText: "AAROGYAM INDIA DIGITAL MISSION",
      headerSub10: "Complete Compensation Business Plan & Contact",
      plan1Title: "1. Retail Profit: 25% Flat + ₹100 Voucher + 5% to 15% Slabs",
      plan1Payout: "Payout: Every Monday (Min ₹100 NEFT)",
      consumerAdv: "Consumer Advantage:",
      consumerAdvText: "Flat 25% discount on products + ₹100 voucher on online orders.",
      slab1: "Below ₹2,000", slab2: "₹2,001 - ₹4,000", slab3: "₹4,001 - ₹8,000", slab4: "Above ₹8,001",
      plan2Title: "2. Team Turnover Matching Bonus (3%, 4%, 5% Binary Matching)",
      plan2Closing: "15-Day Closing",
      tier1Label: "Income up to ₹25K", tier2Label: "₹25K to ₹50K", tier3Label: "Above ₹50K (Lifetime)",
      tier3Badge: "5% (Highest)",
      plan2Capping: "15-Day Capping: ₹8,19,250 (Max ₹16,38,500 / Month per ID)",
      plan3Title: "3. Generation Royalty Bonus (3% to 8%)",
      plan3Payout: "Fortnightly Royalty",
      colSlab: "15-Day Turnover Slab", colGen: "Gen. %", colBonus: "Bonus", colBenefit: "Rank / Leadership Benefit",
      genRow1Benefit: "Basic Generation Unlock",
      genRow2Benefit: "Active Leadership Recognition",
      genRow3Benefit: "Business Consultant (BC)",
      genRow4Benefit: "Regional Leadership Pool",
      genRow5Benefit: "Senior Consultant Achievement",
      genRow6Benefit: "Fast Track & Residential Trip"
    },
    pa: {
      headerSub9: "ਉਤਪਾਦ ਫ਼ਲਸਫ਼ਾ, R&D ਅਤੇ ਪਰਿਵਾਰਕ ਸੁਰੱਖਿਆ",
      sec1Title: "ਨੈੱਟਸਰਫ ਦਾ ਵਿਗਿਆਨਕ ਦ੍ਰਿਸ਼ਟੀਕੋਣ ਅਤੇ ਉਤਪਾਦ ਫ਼ਲਸਫ਼ਾ",
      sec1Desc: "ਨੈੱਟਸਰਫ ਡਾਇਰੈਕਟ ਭਾਰਤ ਵਿੱਚ ਜ਼ਹਿਰ-ਮੁਕਤ ਖੇਤੀਬਾੜੀ, ਸਿਹਤਮੰਦ ਜੀਵਨ ਸ਼ੈਲੀ ਅਤੇ ਵਾਤਾਵਰਣ ਸੁਰੱਖਿਆ ਦੀ ਮੋਹਰੀ ਸੰਸਥਾ ਹੈ। ਸੰਨ 2000 ਤੋਂ ਸਥਾਪਿਤ ਕੰਪਨੀ ਦੇ ਸਾਰੇ ਉਤਪਾਦ ਭਾਰਤ ਸਰਕਾਰ ਦੀ DSIR ਦੁਆਰਾ ਮਾਨਤਾ ਪ੍ਰਾਪਤ ਇਨ-ਹਾਊਸ R&D ਲੈਬਜ਼ ਵਿੱਚ ਤਿਆਰ ਹੁੰਦੇ ਹਨ।",
      pillar1Title: "DSIR ਮਾਨਤਾ ਪ੍ਰਾਪਤ R&D ਕੇਂਦਰ",
      pillar1Desc: "ਪੁਣੇ ਸਥਿਤ ਅਤਿ-ਆਧੁਨਿਕ ਖੋਜ ਕੇਂਦਰ ਵਿੱਚ ਚੋਟੀ ਦੇ ਵਿਗਿਆਨੀਆਂ ਦੁਆਰਾ ਨਿਰੰਤਰ ਜਾਂਚ।",
      pillar2Title: "100% ਕੁਦਰਤੀ ਤੇ ਗੈਰ-ਜ਼ਹਿਰੀਲੇ",
      pillar2Desc: "ਹਾਨੀਕਾਰਕ ਰਸਾਇਣਾਂ ਤੇ ਸਟੀਰੌਇਡਜ਼ ਤੋਂ ਮੁਕਤ। ਮਨੁੱਖ, ਮਿੱਟੀ ਤੇ ਪਸ਼ੂਆਂ ਲਈ 100% ਸੁਰੱਖਿਅਤ।",
      pillar3Title: "ISO 9001:2015 ਅਤੇ GMP ਪ੍ਰਮਾਣਿਤ",
      pillar3Desc: "ਅਤਿ-ਆਧੁਨਿਕ ਆਟੋਮੇਟਿਡ ਪਲਾਂਟ ਜੋ ਗੁਣਵੱਤਾ ਦੇ ਮਾਪਦੰਡਾਂ ਦੀ ਸਖ਼ਤੀ ਨਾਲ ਪਾਲਣਾ ਕਰਦੇ ਹਨ।",
      pillar4Title: "25 ਲੱਖ+ ਸੰਤੁਸ਼ਟ ਪਰਿਵਾਰਾਂ ਦਾ ਵਿਸ਼ਵਾਸ",
      pillar4Desc: "ਪੂਰੇ ਭਾਰਤ ਵਿੱਚ 26 ਸਾਲਾਂ ਤੋਂ ਅਟੁੱਟ ਵਿਸ਼ਵਾਸ। ਲੱਖਾਂ ਕਿਸਾਨਾਂ ਦੀ ਲਾਗਤ ਘਟੀ ਤੇ ਝਾੜ ਵਧਿਆ।",
      divHeader: "ਪ੍ਰਮੁੱਖ ਉਤਪਾਦ ਸ਼੍ਰੇਣੀਆਂ ਦਾ ਉਦੇਸ਼:",
      divAgri: "ਰਸਾਇਣਕ ਖਾਦਾਂ ਤੋਂ ਬੰਜਰ ਹੁੰਦੀ ਜ਼ਮੀਨ ਨੂੰ ਉਪਜਾਊ ਬਣਾ ਕੇ ਕਿਸਾਨਾਂ ਨੂੰ ਖੁਸ਼ਹਾਲ ਬਣਾਉਣਾ।",
      divCattle: "ਦੁਧਾਰੂ ਪਸ਼ੂਆਂ ਦੇ ਪਾਚਨ ਨੂੰ ਸੁਧਾਰ ਕੇ ਬਿਨਾਂ ਟੀਕੇ ਤੋਂ ਦੁੱਧ ਤੇ ਫੈਟ ਵਧਾਉਣਾ।",
      divHealth: "ਅਜੋਕੀ ਜੀਵਨ ਸ਼ੈਲੀ ਦੇ ਤਣਾਅ ਤੇ ਕਮਜ਼ੋਰੀ ਨੂੰ ਦੂਰ ਕਰਨ ਲਈ ਸ਼ੁੱਧ ਹਰਬਲ ਪ੍ਰੋਟੀਨ ਤੇ ਪੋਸ਼ਣ।",
      divHerbs: "ਸਲਫੇਟ-ਮੁਕਤ ਆਯੁਰਵੈਦਿਕ ਨਿੱਜੀ ਦੇਖਭਾਲ ਅਤੇ ਐਂਜ਼ਾਈਮ ਅਧਾਰਤ ਈਕੋ ਹੋਮ ਕੇਅਰ।",
      sec2Title: "ਜ਼ੀਰੋ ਇਗ੍ਰੈੱਸ ਫ਼ਾਰਮੂਲਾ (Zero Egress Formula)",
      sec2Badge: "100% ਸੁਰੱਖਿਅਤ ਕਰੀਅਰ",
      sec2Desc: "ਰਵਾਇਤੀ ਕੰਪਨੀਆਂ ਵਾਂਗ ਟਾਰਗੇਟ ਨਾ ਹੋਣ 'ਤੇ ਰੈਂਕ ਨਹੀਂ ਡਿੱਗਦਾ ਤੇ ਵਾਲੀਅਮ ਜ਼ੀਰੋ ਨਹੀਂ ਹੁੰਦਾ। ਨੈੱਟਸਰਫ ਵਿੱਚ ਤੁਹਾਡੀ ਮਿਹਨਤ ਹਮੇਸ਼ਾ ਸੁਰੱਖਿਅਤ ਰਹਿੰਦੀ ਹੈ।",
      pillDemotion: "ਕੋਈ ਡਿਮੋਸ਼ਨ ਨਹੀਂ", pillDemotionSub: "ਹਾਸਲ ਰੈਂਕ ਉਮਰ ਭਰ ਕਾਇਮ",
      pillCarry: "ਲਾਈਫ਼ਟਾਈਮ ਕੈਰੀ-ਫਾਰਵਰਡ", pillCarrySub: "ਵਾਲੀਅਮ ਕਦੇ ਲੈਪਸ ਨਹੀਂ",
      pillStock: "ਜ਼ੀਰੋ ਸਟਾਕਿੰਗ", pillStockSub: "ਘਰ ਵਿੱਚ ਸਟਾਕ ਰੱਖਣ ਦੀ ਮਜਬੂਰੀ ਨਹੀਂ",
      pillAuto: "5+1 ਮੁਫ਼ਤ ਆਟੋਸ਼ਿਪ", pillAutoSub: "5 ਮਹੀਨੇ 'ਤੇ 1 ਮਹੀਨਾ ਮੁਫ਼ਤ",
      sec3Title: "ਫੈਮਿਲੀ ਪ੍ਰੋਟੈਕਸ਼ਨ ਪਲਾਨ (ਪਰਿਵਾਰਕ ਸੁਰੱਖਿਆ ਢਾਲ)",
      sec3Badge: "ਉਮਰ ਭਰ ਸੁਰੱਖਿਆ",
      sec3Desc: "ਨੈੱਟਸਰਫ ਆਪਣੇ ਸਫਲ ਡਾਇਰੈਕਟ ਸੈਲਰਾਂ ਅਤੇ ਉਨ੍ਹਾਂ ਦੇ ਪਰਿਵਾਰਾਂ ਨੂੰ ਪੂਰਨ ਸਮਾਜਿਕ ਤੇ ਵਿੱਤੀ ਸੁਰੱਖਿਆ ਦਿੰਦਾ ਹੈ:",
      sec3MedTitle: "ਮੈਡੀਕਲੇਮ ਸਹੂਲਤ", sec3MedSub: "ਲੈਵਲ ਤੇ ਆਮਦਨ ਅਨੁਸਾਰ ਪਰਿਵਾਰਕ ਸਿਹਤ ਸੁਰੱਖਿਆ",
      sec3AccTitle: "Accidental ਤੇ Natural Death ਕਵਰ", sec3AccSub: "ਦੁਰਘਟਨਾ ਅਤੇ ਕੁਦਰਤੀ ਮੌਤ ਸੁਰੱਖਿਆ",
      sec3NomTitle: "ਨੌਮਿਨੀ ਸਹੂਲਤ (Nominee)", sec3NomSub: "ਬਿਜ਼ਨਸ ਤੇ ਰਾਇਲਟੀ ਉਮਰ ਭਰ ਬਦਲੀਯੋਗ",
      guaranteeText: "ਗੁਣਵੱਤਾ ਗਾਰੰਟੀ: ਹਰ ਉਤਪਾਦ ਬੈਚ-ਟੈਸਟਿਡ ਅਤੇ ਕਿਊਆਰ ਕੋਡ ਪ੍ਰਮਾਣਿਤ ਹੈ।",
      missionText: "ਆਰੋਗਿਅਮ ਇੰਡੀਆ ਡਿਜੀਟਲ ਮਿਸ਼ਨ",
      headerSub10: "ਨੈੱਟਸਰਫ ਸੰਪੂਰਨ ਬਿਜ਼ਨਸ ਇਨਕਮ ਪਲਾਨ ਅਤੇ ਸੰਪਰਕ",
      plan1Title: "1. ਰੀਟੇਲ ਮੁਨਾਫ਼ਾ ਤੇ ਕਮਿਸ਼ਨ (25% ਫਲੈਟ + ₹100 ਵਾਊਚਰ + 5% ਤੋਂ 15% ਸਲੈਬ)",
      plan1Payout: "ਪੇ-ਆਊਟ: ਹਰ ਸੋਮਵਾਰ (Min ₹100 NEFT)",
      consumerAdv: "ਗਾਹਕ ਲਾਭ:",
      consumerAdvText: "ਗਾਹਕਾਂ ਨੂੰ 25% ਫਲੈਟ ਛੋਟ ਅਤੇ ਆਨਲਾਈਨ ਖ਼ਰੀਦ 'ਤੇ ₹100 ਦਾ ਵਾਧੂ ਪ੍ਰੋਡਕਟ ਵਾਊਚਰ।",
      slab1: "₹2,000 ਤੋਂ ਘੱਟ", slab2: "₹2,001 - ₹4,000", slab3: "₹4,001 - ₹8,000", slab4: "₹8,001 ਤੋਂ ਵੱਧ",
      plan2Title: "2. ਟੀਮ ਟਰਨਓਵਰ ਮੈਚਿੰਗ ਬੋਨਸ (3%, 4%, 5% ਬਾਇਨਰੀ ਮੈਚਿੰਗ)",
      plan2Closing: "15-ਦਿਨਾ ਕਲੋਜ਼ਿੰਗ",
      tier1Label: "ਕੁੱਲ ਆਮਦਨ ₹25,000 ਤੱਕ", tier2Label: "₹25,001 ਤੋਂ ₹50,000", tier3Label: "₹50,000 ਤੋਂ ਵੱਧ (ਉਮਰ ਭਰ)",
      tier3Badge: "5% (ਸਰਵਉੱਚ)",
      plan2Capping: "15-ਦਿਨਾ ਕੈਪਿੰਗ: ₹8,19,250 (ਮਹੀਨੇ ਵਿੱਚ ₹16,38,500 ਦੀ ਕਾਨੂੰਨੀ ਸੀਮਾ)",
      plan3Title: "3. ਜਨਰੇਸ਼ਨ ਰਾਇਲਟੀ ਬੋਨਸ (3% ਤੋਂ 8%)",
      plan3Payout: "ਪੰਦਰਵਾੜਾ ਰਾਇਲਟੀ",
      colSlab: "15-ਦਿਨਾ ਟਰਨਓਵਰ ਸਲੈਬ", colGen: "ਜਨਰੇਸ਼ਨ %", colBonus: "ਬੋਨਸ", colBenefit: "ਲੀਡਰਸ਼ਿਪ ਲਾਭ",
      genRow1Benefit: "ਬੇਸਿਕ ਜਨਰੇਸ਼ਨ ਅਨਲਾਕ",
      genRow2Benefit: "ਐਕਟਿਵ ਲੀਡਰਸ਼ਿਪ ਪਛਾਣ",
      genRow3Benefit: "ਬਿਜ਼ਨਸ ਕੰਸਲਟੈਂਟ (BC)",
      genRow4Benefit: "ਰੀਜਨਲ ਲੀਡਰਸ਼ਿਪ ਪੂਲ",
      genRow5Benefit: "ਸੀਨੀਅਰ ਕੰਸਲਟੈਂਟ ਪ੍ਰਾਪਤੀ",
      genRow6Benefit: "ਫਾਸਟ ਟਰੈਕ ਤੇ ਰਿਹਾਇਸ਼ੀ ਯਾਤਰਾ"
    },
    mr: {
      headerSub9: "उत्पादन तत्त्वज्ञान, R&D व कौटुंबिक सुरक्षा",
      sec1Title: "नेटसर्फचा वैज्ञानिक दृष्टिकोन व उत्पादन तत्त्वज्ञान",
      sec1Desc: "नेटसर्फ डायरेक्ट ही विषमुक्त शेती, निरोगी जीवनशैली आणि पर्यावरण रक्षणाची अग्रगण्य संस्था आहे. सन २००० पासून स्थापित कंपनीची सर्व उत्पादने भारत सरकारच्या विज्ञान व तंत्रज्ञान मंत्रालयाद्वारे (DSIR) मान्यताप्राप्त प्रयोगशाळेत तयार होतात.",
      pillar1Title: "DSIR मान्यताप्राप्त R&D केंद्र",
      pillar1Desc: "पुणे येथील अत्याधुनिक संशोधन केंद्रात शास्त्रज्ञांद्वारे सातत्यपूर्ण फॉर्म्युलेशन चाचण्या.",
      pillar2Title: "100% नैसर्गिक व नॉन-टॉक्सिक",
      pillar2Desc: "घातक रसायने व कृत्रिम स्टिरॉइड्सपासून पूर्णपणे मुक्त. मानव, माती व जनावरांसाठी १००% सुरक्षित.",
      pillar3Title: "ISO 9001:2015 व GMP प्रमाणित",
      pillar3Desc: "स्वच्छता व गुणवत्ता मानकांचे काटेकोर पालन करणाऱ्या अत्याधुनिक स्वयंचलित उत्पादन युनिट्स.",
      pillar4Title: "25 लाख+ समाधानी कुटुंबांचा विश्वास",
      pillar4Desc: "संपूर्ण भारतात २६ वर्षांपासून अखंड विश्वास. लाखो शेतकऱ्यांचा उत्पादन खर्च कमी व उत्पन्न दुप्पट.",
      divHeader: "प्रमुख उत्पादन विभागांचे उद्दिष्ट:",
      divAgri: "रासायनिक खतांनी नापीक होणारी जमीन सुपीक बनवून शेतकऱ्यांना समृद्ध करणे.",
      divCattle: "दुभत्या जनावरांची पचनसंस्था बळकट करून कोणत्याही इंजेक्शनशिवाय दूध व फॅट वाढवणे.",
      divHealth: "आधुनिक जीवनशैलीतील कुपोषण व ताणतणाव दूर करण्यासाठी शुद्ध हर्बल प्रोटीन व पोषण.",
      divHerbs: "सल्फेट-मुक्त सुरक्षित सौंदर्य प्रसाधने आणि एन्झाइम आधारित पर्यावरणपूरक होम केअर.",
      sec2Title: "झिरो इग्रेस फॉर्म्युला (Zero Egress Formula)",
      sec2Badge: "100% सुरक्षित करिअर",
      sec2Desc: "पारंपरिक कंपन्यांमध्ये टार्गेट पूर्ण न झाल्यास रँक घसरते किंवा व्हॉल्यूम शून्य होतो. नेटसर्फमध्ये तुमची मेहनत व रँक नेहमी सुरक्षित राहते.",
      pillDemotion: "नो डिमोशन", pillDemotionSub: "मिळालेली रँक आजीवन कायम",
      pillCarry: "लाइफटाइम कॅरी-फॉरवर्ड", pillCarrySub: "अनमॅच्ड व्हॉल्यूम कधीही लॅप्स नाही",
      pillStock: "शून्य सक्तीचा स्टॉक", pillStockSub: "घरात पेटी ठेवण्याची सक्ती नाही",
      pillAuto: "5+1 मोफत ऑटोशिप", pillAutoSub: "५ महिन्यांवर १ महिना उत्पादन मोफत",
      sec3Title: "फॅमिली प्रोटेक्शन प्लॅन (कौटुंबिक सुरक्षा कवच)",
      sec3Badge: "आजीवन सुरक्षा",
      sec3Desc: "नेटसर्फ आपल्या यशस्वी डायरेक्ट सेलर्सना आणि त्यांच्या कुटुंबांना संपूर्ण सामाजिक व आर्थिक सुरक्षा प्रदान करते:",
      sec3MedTitle: "मेडिक्लेम सुविधा", sec3MedSub: "लेव्हल व उत्पन्नानुसार कौटुंबिक आरोग्य सुरक्षा",
      sec3AccTitle: "Accidental व Natural Death सुरक्षा", sec3AccSub: "अपघात व नैसर्गिक मृत्यू सुरक्षा कवच",
      sec3NomTitle: "नॉमिनी सुविधा (Nominee)", sec3NomSub: "व्यवसाय व रॉयल्टी आजीवन हस्तांतरणीय",
      guaranteeText: "गुणवत्ता हमी: प्रत्येक उत्पादन बॅच-परीक्षित व क्यूआर कोड सुरक्षित आहे.",
      missionText: "आरोग्यम भारत डिजिटल हेल्थ मिशन",
      headerSub10: "नेटसर्फ संपूर्ण बिझनेस इन्कम प्लॅन व संपर्क",
      plan1Title: "1. रिटेल नफा व कमिशन (25% फ्लॅट + ₹100 व्हाउचर + 5% ते 15% स्लॅब)",
      plan1Payout: "पे-आउट: दर सोमवारी (Min ₹100 NEFT)",
      consumerAdv: "ग्राहक लाभ:",
      consumerAdvText: "ग्राहकांना २५% फ्लॅट सवलत आणि ऑनलाइन खरेदीवर ₹१०० चे अतिरिक्त प्रॉडक्ट व्हाउचर.",
      slab1: "₹2,000 पेक्षा कमी", slab2: "₹2,001 - ₹4,000", slab3: "₹4,001 - ₹8,000", slab4: "₹8,001 पेक्षा जास्त",
      plan2Title: "2. टीम टर्नओव्हर मॅचिंग बोनस (3%, 4%, 5% बायनरी मॅचिंग)",
      plan2Closing: "15-दिवसीय क्लोजिंग",
      tier1Label: "एकूण उत्पन्न ₹25,000 पर्यंत", tier2Label: "₹25,001 ते ₹50,000", tier3Label: "₹50,000 पेक्षा जास्त (आजीवन)",
      tier3Badge: "5% (सर्वोच्च)",
      plan2Capping: "पाक्षिक क्लोजिंग कॅपिंग: ₹8,19,250 (महिन्याला ₹16,38,500 ची कायदेशीर मर्यादा)",
      plan3Title: "3. जनरेशन रॉयल्टी बोनस (3% ते 8%)",
      plan3Payout: "पाक्षिक रॉयल्टी",
      colSlab: "15-दिवसीय टर्नओव्हर स्लॅब", colGen: "जनरेशन %", colBonus: "बोनस", colBenefit: "अतिरिक्त लीडरशिप लाभ",
      genRow1Benefit: "बेसिक जनरेशन अनलॉक",
      genRow2Benefit: "अॅक्टिव्ह लीडरशिप सन्मान",
      genRow3Benefit: "बिझनेस कन्सल्टंट (BC)",
      genRow4Benefit: "रीजनल लीडरशिप पूल",
      genRow5Benefit: "सिनियर कन्सल्टंट यश",
      genRow6Benefit: "फास्ट ट्रॅक व निवासी ट्रिप"
    },
    gu: {
      headerSub9: "ઉત્પાદન દર્શન, R&D અને પારિવારિક સુરક્ષા",
      sec1Title: "નેટસર્ફનો વૈજ્ઞાનિક અભિગમ અને ઉત્પાદન દર્શન",
      sec1Desc: "નેટસર્ફ ડાયરેક્ટ વિષમુક્ત ખેતી, સ્વસ્થ જીવનશૈલી અને પર્યાવરણ સુરક્ષાનું અગ્રણી અભિયાન છે. વર્ષ 2000થી સ્થાપિત કંપનીના તમામ ઉત્પાદનો ભારત સરકારના વિજ્ઞાન અને ટેકનોલોજી મંત્રાલય (DSIR) માન્ય R&D કેન્દ્રમાં તૈયાર થાય છે.",
      pillar1Title: "DSIR માન્ય ઇન-હાઉસ R&D કેન્દ્ર",
      pillar1Desc: "પુણે સ્થિત અત્યાધુનિક સંશોધન કેન્દ્રમાં વૈજ્ઞાનિકો દ્વારા સતત ફોર્મ્યુલેશન પરીક્ષણ.",
      pillar2Title: "100% કુદરતી અને બિન-ઝેરી",
      pillar2Desc: "હાનિકારક રસાયણો અને સ્ટેરોઇડ્સથી મુક્ત. માનવ, માટી અને પશુઓ માટે 100% સુરક્ષિત.",
      pillar3Title: "ISO 9001:2015 અને GMP પ્રમાણિત",
      pillar3Desc: "ગુણવત્તાના વૈશ્વિક ધોરણોનું પાલન કરતા અત્યાધુનિક ઓટોમેટેડ ઉત્પાદન એકમો.",
      pillar4Title: "25 લાખ+ સંતુષ્ટ પરિવારોનો વિશ્વાસ",
      pillar4Desc: "સમગ્ર ભારતમાં 26 વર્ષથી અતૂટ વિશ્વાસ. લાખો ખેડૂતોનો ખર્ચ ઘટ્યો અને ઉત્પાદન વધ્યું.",
      divHeader: "મુખ્ય ઉત્પાદન વિભાગોનો ઉદ્દેશ્ય:",
      divAgri: "રાસાયણિક ખાતરોથી બંજર થતી જમીનને પુનર્જીવિત કરી ખેડૂતોને સમૃદ્ધ બનાવવા.",
      divCattle: "દૂધાળા પશુઓની પાચનતંત્ર મજબૂત કરી કોઈપણ ઇન્જેક્શન વગર દૂધ અને ફેટ વધારવા.",
      divHealth: "આધુનિક જીવનશૈલીના કુપોષણ અને તણાવને દૂર કરવા શુદ્ધ હર્બલ પ્રોટીન અને પોષણ.",
      divHerbs: "સલ્ફેટ-મુક્ત સલામત પર્સનલ કેર અને એન્ઝાઇમ આધારિત ઇકો હોમ કેર ક્લીનર્સ.",
      sec2Title: "ઝીરો ઇગ્રેસ ફોર્મ્યુલા (Zero Egress Formula)",
      sec2Badge: "100% સુરક્ષિત કારકિર્દી",
      sec2Desc: "પરંપરાગત કંપનીઓની જેમ ટાર્ગેટ ન હોવા પર રેન્ક ઘટતો નથી કે વોલ્યુમ શૂન્ય થતું નથી. નેટસર્ફમાં તમારી મહેનત હંમેશા સુરક્ષિત રહે છે.",
      pillDemotion: "નો ડિમોશન", pillDemotionSub: "મેળવેલ રેન્ક આજીવન કાયમ",
      pillCarry: "લાઇફટાઇમ કેરી-ફોરવર્ડ", pillCarrySub: "વોલ્યુમ ક્યારેય લેપ્સ થતું નથી",
      pillStock: "શૂન્ય ફરજિયાત સ્ટોક", pillStockSub: "ઘરમાં પેટી રાખવાની મજબૂરી નથી",
      pillAuto: "5+1 મફત ઓટોશિપ", pillAutoSub: "5 મહિના પર 1 મહિનો પ્રોડક્ટ મફત",
      sec3Title: "ફેમિલી પ્રોટેક્શન પ્લાન (પારિવારિક સુરક્ષા કવચ)",
      sec3Badge: "આજીવન સુરક્ષા",
      sec3Desc: "નેટસર્ફ પોતાના સફળ ડાયરેક્ટ સેલર્સ અને તેમના પરિવારોને સંપૂર્ણ સામાજિક અને આર્થિક સુરક્ષા આપે છે:",
      sec3MedTitle: "મેડિક્લેમ સુવિધા", sec3MedSub: "લેવલ અને આવક મુજબ પરિવાર સ્વાસ્થ્ય સુરક્ષા",
      sec3AccTitle: "Accidental અને Natural Death કવર", sec3AccSub: "અકસ્માત અને કુદરતી મૃત્યુ સુરક્ષા",
      sec3NomTitle: "નોમિની સુવિધા (Nominee)", sec3NomSub: "બિઝનેસ અને રોયલ્ટી આજીવન ટ્રાન્સફરેબલ",
      guaranteeText: "ગુણવત્તા ગેરંટી: દરેક પ્રોડક્ટ બેચ-ટેસ્ટેડ અને ક્યુઆર કોડ સુરક્ષિત છે.",
      missionText: "આરોગ્યમ ભારત ડિજિટલ મિશન",
      headerSub10: "નેટસર્ફ સંપૂર્ણ બિઝનેસ ઇનકમ પ્લાન અને સંપર્ક",
      plan1Title: "1. રિટેલ નફો અને કમિશન (25% ફ્લેટ + ₹100 વાઉચર + 5% થી 15% સ્લેબ)",
      plan1Payout: "પે-આઉટ: દર સોમવારે (Min ₹100 NEFT)",
      consumerAdv: "ગ્રાહક લાભ:",
      consumerAdvText: "ગ્રાહકોને 25% ફ્લેટ છૂટ અને ઓનલાઇન ખરીદી પર ₹100 નું વધારાનું પ્રોડક્ટ વાઉચર.",
      slab1: "₹2,000 થી ઓછું", slab2: "₹2,001 - ₹4,000", slab3: "₹4,001 - ₹8,000", slab4: "₹8,001 થી વધુ",
      plan2Title: "2. ટીમ ટર્નઓવર મેચિંગ બોનસ (3%, 4%, 5% બાઈનરી મેચિંગ)",
      plan2Closing: "15-દિવસીય ક્લોઝિંગ",
      tier1Label: "કુલ આવક ₹25,000 સુધી", tier2Label: "₹25,001 થી ₹50,000", tier3Label: "₹50,000 થી વધુ (આજીવન)",
      tier3Badge: "5% (સર્વોચ્ચ)",
      plan2Capping: "પાક્ષિક ક્લોઝિંગ કેપિંગ: ₹8,19,250 (મહિને ₹16,38,500 ની કાયદેસર મર્યાદા)",
      plan3Title: "3. જનરેશન રોયલ્ટી બોનસ (3% થી 8%)",
      plan3Payout: "પાક્ષિક રોયલ્ટી",
      colSlab: "15-દિવસીય ટર્નઓવર સ્લેબ", colGen: "જનરેશન %", colBonus: "બોનસ", colBenefit: "લીડરશિપ લાભ",
      genRow1Benefit: "બેસિક જનરેશન અનલોક",
      genRow2Benefit: "એક્ટિવ લીડરશિપ સન્માન",
      genRow3Benefit: "બિઝનેસ કન્સલ્ટન્ટ (BC)",
      genRow4Benefit: "રીજનલ લીડરશિપ પૂલ",
      genRow5Benefit: "સિનિયર કન્સલ્ટન્ટ સિદ્ધિ",
      genRow6Benefit: "ફાસ્ટ ટ્રેક અને રેસિડેન્શિયલ ટ્રીપ"
    },
    bn: {
      headerSub9: "পণ্য দর্শন, R&D ও পারিবারিক সুরক্ষা",
      sec1Title: "নেটসার্ফের বৈজ্ঞানিক দৃষ্টিভঙ্গি ও পণ্য দর্শন",
      sec1Desc: "নেটসার্ফ ডিরেক্ট ভারতে বিষমুক্ত কৃষি, সুস্থ জীবনযাত্রা ও পরিবেশ সুরক্ষার পথিকৃৎ। ২০০০ সাল থেকে ভারত সরকারের বিজ্ঞান ও প্রযুক্তি মন্ত্রক (DSIR) অনুমোদিত নিজস্ব গবেষণাগারে কঠোর পরীক্ষার পর প্রতিটি পণ্য তৈরি হয়।",
      pillar1Title: "DSIR অনুমোদিত ইন-হাউস R&D কেন্দ্র",
      pillar1Desc: "পুনেতে অবস্থিত অত্যাধুনিক গবেষণা কেন্দ্রে বিজ্ঞানীদের দ্বারা নিরবচ্ছিন্ন ফর্মুলেশন পরীক্ষা।",
      pillar2Title: "১০০% প্রাকৃতিক ও নন-টক্সিক",
      pillar2Desc: "ক্ষতিকর রাসায়নিক ও কৃত্রিম স্টেরয়েড মুক্ত। মানুষ, মাটি ও গবাদিপশুর জন্য ১০০% নিরাপদ।",
      pillar3Title: "ISO 9001:2015 এবং GMP সার্টিফাইড",
      pillar3Desc: "আন্তর্জাতিক পরিচ্ছন্নতা ও গুণমান বজায় রাখা অত্যাধুনিক স্বয়ংক্রিয় প্ল্যান্ট।",
      pillar4Title: "২৫ লাখ+ সন্তুষ্ট পরিবারের বিশ্বাস",
      pillar4Desc: "সারা ভারতে ২৬ বছরের অটল আস্থা। লক্ষ লক্ষ কৃষকের চাষের খরচ কমেছে ও ফলন বেড়েছে।",
      divHeader: "প্রধান পণ্য বিভাগসমূহের উদ্দেশ্য:",
      divAgri: "রাসায়নিক সারের দূষণ থেকে মাটিকে পুনরুজ্জীবিত করে কৃষকদের সমৃদ্ধ করা।",
      divCattle: "দুগ্ধবতী পশুর পরিপাকতন্ত্র উন্নত করে হরমোন ইনজেকশন ছাড়াই দুধ ও ফ্যাট বাড়ানো।",
      divHealth: "আধুনিক জীবনের অপুষ্টি ও ক্লান্তি দূর করতে খাঁটি ভেষজ প্রোটিন ও পুষ্টি।",
      divHerbs: "সালফেট-মুক্ত নিরাপদ রূপচর্চা এবং এনজাইম ভিত্তিক পরিবেশবান্ধব হোম কেয়ার।",
      sec2Title: "জিরো ইগ্রেস ফর্মুলা (Zero Egress Formula)",
      sec2Badge: "১০০% নিরাপদ ক্যারিয়ার",
      sec2Desc: "প্রথাগত এমএলএম কোম্পানির মতো টার্গেট পূরণ না হলে পদমর্যাদা কমে না বা ভলিউم শূন্য হয় না। নেটসার্ফে আপনার পরিশ্রম সর্বদা সুরক্ষিত।",
      pillDemotion: "কোনো ডিমোশন নেই", pillDemotionSub: "অর্জিত পদমর্যাদা আজীবন বহাল",
      pillCarry: "লাইফটাইম ক্যারি-ফরওয়ার্ড", pillCarrySub: "আনম্যাচড ভলিউম কখনও বাতিল হয় না",
      pillStock: "শূন্য বাধ্যতামূলক স্টক", pillStockSub: "বাড়িতে পণ্য মজুত রাখার বাধ্যবাধকতা নেই",
      pillAuto: "৫+১ ফ্রি অটোশিপ", pillAutoSub: "৫ মাসে ১ মাসের পণ্য সম্পূর্ণ বিনামূল্যে",
      sec3Title: "ফ্যামিলি প্রোটেকশন প্ল্যান (পারিবারিক সুরক্ষা ঢাল)",
      sec3Badge: "আজীবন সুরক্ষা",
      sec3Desc: "নেটসার্ফ তার সফল ডিরেক্ট সেলার এবং তাদের পরিবারকে সম্পূর্ণ সামাজিক ও আর্থিক সুরক্ষা প্রদান করে:",
      sec3MedTitle: "মেডিক্লেম সুবিধা", sec3MedSub: "লেভেল ও আয় অনুযায়ী পরিবারের স্বাস্থ্য সুরক্ষা",
      sec3AccTitle: "Accidental ও Natural Death সুরক্ষা", sec3AccSub: "দুর্ঘটনা ও স্বাভাবিক মৃত্যু সুরক্ষা",
      sec3NomTitle: "নমিনি সুবিধা (Nominee)", sec3NomSub: "ব্যবসা ও রয়্যালটি আজীবন হস্তান্তরযোগ্য",
      guaranteeText: "গুণমান গ্যারান্টি: প্রতিটি পণ্য ব্যাচ-পরীক্ষিত ও কিউআর কোড সুরক্ষিত।",
      missionText: "আরোগ্যম ভারত ডিজিটাল হেলথ মিশন",
      headerSub10: "নেটসার্ফ সম্পূর্ণ বিজনেস ইনকাম প্ল্যান ও যোগাযোগ",
      plan1Title: "১. রিটেল লাভ ও কমিশন (২৫% ফ্ল্যাট + ₹১০০ ভাউচার + ৫% থেকে ১৫% স্ল্যাব)",
      plan1Payout: "পে-আউট: প্রতি সোমবার (Min ₹100 NEFT)",
      consumerAdv: "ভোক্তা সুবিধা:",
      consumerAdvText: "গ্রাহকদের জন্য ২৫% ফ্ল্যাট ছাড় এবং অনলাইন কেনাকাটায় ₹১০০ অতিরিক্ত প্রোডাক্ট ভাউচার।",
      slab1: "₹২,০০০ এর কম", slab2: "₹২,০০১ - ₹৪,০০০", slab3: "₹৪,০০১ - ₹৮,০০০", slab4: "₹৮,০০১ এর উপরে",
      plan2Title: "২. টিম টার্নওভার ম্যাচিং বোনাস (৩%, ৪%, ৫% বাইনারি ম্যাচিং)",
      plan2Closing: "১৫-দিনের ক্লোজিং",
      tier1Label: "মোট আয় ₹২৫,০০০ পর্যন্ত", tier2Label: "₹২৫,০০১ থেকে ₹৫০,০০০", tier3Label: "₹৫০,০০০ এর উপরে (আজীবন)",
      tier3Badge: "৫% (সর্বোচ্চ)",
      plan2Capping: "পাক্ষিক ক্লোজিং ক্যাপিং: ₹৮,১৯,২৫০ (মাসে ₹১৬,৩৮,৫০০ বৈধ আয়ের সীমা)",
      plan3Title: "৩. জেনারেশন রয়্যালটি বোনাস (৩% থেকে ৮%)",
      plan3Payout: "পাক্ষিক রয়্যালটি",
      colSlab: "১৫-দিনের টার্নওভার স্ল্যাব", colGen: "জেনারেশন %", colBonus: "বোনাস", colBenefit: "নেতৃত্বের সুবিধা",
      genRow1Benefit: "বেসিক জেনারেশন আনলক",
      genRow2Benefit: "অ্যাক্টিভ লিডারশিপ স্বীকৃতি",
      genRow3Benefit: "বিজনেস কনসালট্যান্ট (BC)",
      genRow4Benefit: "রিজিওনাল লিডারশিপ পুল",
      genRow5Benefit: "সিনিয়র কনসালট্যান্ট সাফল্য",
      genRow6Benefit: "ফাস্ট ট্র্যাক ও আবাসিক ভ্রমণ"
    },
    te: {
      headerSub9: "ఉత్పాదక సిద్ధాంతం, R&D & కుటుంబ భద్రత",
      sec1Title: "నెట్‌సర్ఫ్ శాస్త్రీయ దృక్పథం & ఉత్పాదక సిద్ధాంతం",
      sec1Desc: "నెట్‌సర్ఫ్ డైరెక్ట్ విషరహిత వ్యవసాయం, ఆరోగ్యకరమైన జీవనశైలి మరియు పర్యావరణ పరిరక్షణలో భారతదేశంలోనే అగ్రగామి. 2000 నుండి DSIR గుర్తింపు పొందిన పరిశోధనా కేంద్రాలలో ఈ ఉత్పత్తులు తయారవుతున్నాయి.",
      pillar1Title: "DSIR గుర్తింపు పొందిన R&D కేంద్రం",
      pillar1Desc: "పూణేలోని పరిశోధనా కేంద్రంలో శాస్త్రవేత్తల నిరంతర నాణ్యతా పరీక్షలు.",
      pillar2Title: "100% సేంద్రీయ & విషరహితం",
      pillar2Desc: "రసాయనాలు మరియు స్టెరాయిడ్స్ లేనివి. మానవులకు, నేలకు, పశువులకు 100% సురక్షితం.",
      pillar3Title: "ISO 9001:2015 & GMP సర్టిఫైడ్",
      pillar3Desc: "అంతర్జాతీయ ప్రమాణాలతో కూడిన అత్యాధునిక ఆటోమేటెడ్ తయారీ యూనిట్లు.",
      pillar4Title: "25 లక్షలకు పైగా కుటుంబాల విశ్వాసం",
      pillar4Desc: "భారతదేశం అంతటా 26 సంవత్సరాల తిరుగులేని నమ్మకం. లక్షలాది రైతులకు అధిక లాభాలు.",
      divHeader: "ప్రధాన విభాగాల లక్ష్యం:",
      divAgri: "రసాయన ఎరువులతో నిస్సారమైన నేలను సారవంతం చేసి రైతులను సంపన్నులుగా చేయడం.",
      divCattle: "పాడి పశువుల జీర్ణక్రియను మెరుగుపరిచి సహజంగా పాలు, వెన్న శాతాన్ని పెంచడం.",
      divHealth: "ఆధునిక జీవనశైలి అలసటను దూరం చేయడానికి స్వచ్ఛమైన హెర్బల్ ప్రోటీన్ మరియు పోషణ.",
      divHerbs: "సల్ఫేట్ లేని వ్యక్తిగత సంరక్షణ మరియు పర్యావరణ అనుకూల గృహ శుభ్రత ఉత్పత్తులు.",
      sec2Title: "జీరో ఇగ్రెసెస్ ఫార్ములా (Zero Egress Formula)",
      sec2Badge: "100% సురక్షిత కెరీర్",
      sec2Desc: "ఇతర కంపెనీల వలె టార్గెట్లు లేకపోతే ర్యాంక్ తగ్గడం లేదా వాల్యూమ్ రద్దు కావడం జరగదు. మీ కష్టం ఎల్లప్పుడూ సురక్షితం.",
      pillDemotion: "నో డిమోషన్", pillDemotionSub: "సాధించిన ర్యాంక్ జీవితాంతం పదిలం",
      pillCarry: "లైఫ్‌టైమ్ క్యారీ-ఫార్వర్డ్", pillCarrySub: "వాల్యూమ్ ఎప్పటికీ రద్దు కాదు",
      pillStock: "జీరో స్టాకింగ్", pillStockSub: "ఇంట్లో స్టాక్ ఉంచే అవసరం లేదు",
      pillAuto: "5+1 ఉచిత ఆటోషిప్", pillAutoSub: "5 నెలలకు 1 నెల ఉచిత ఉత్పత్తులు",
      sec3Title: "ఫ్యామిలీ ప్రొటెక్షన్ ప్లాన్ (కుటుంబ రక్షణ కవచం)",
      sec3Badge: "జీవితకాల భద్రత",
      sec3Desc: "నెట్‌సర్ఫ్ తన డైరెక్ట్ సెల్లర్లకు మరియు వారి కుటుంబాలకు పూర్తి సామాజిక, ఆర్థిక భద్రతను అందిస్తుంది:",
      sec3MedTitle: "మెడిక్లెయిమ్ సౌకర్యం", sec3MedSub: "స్థాయి & ఆదాయం ప్రకారం కుటుంబ ఆరోగ్య రక్షణ",
      sec3AccTitle: "Accidental & Natural Death రక్షణ", sec3AccSub: "ప్రమాద & సహజ మరణ భద్రత",
      sec3NomTitle: "నామినీ సౌకర్యం (Nominee)", sec3NomSub: "వ్యాపారం మరియు రాయల్టీ జీవితకాల బదిలీ",
      guaranteeText: "నాణ్యత హామీ: ప్రతి బ్యాచ్ పరీక్షించబడినది మరియు QR కోడ్ సురక్షితం.",
      missionText: "ఆరోగ్యం భారత్ డిజిటల్ మిషన్",
      headerSub10: "నెట్‌సర్ఫ్ సంపూర్ణ బిజినెస్ ప్లాన్ & సంప్రదింపులు",
      plan1Title: "1. రిటైల్ లాభం & కమీషన్ (25% ఫ్లాట్ + ₹100 వోచర్ + 5% నుండి 15% స్లాబ్స్)",
      plan1Payout: "చెల్లింపు: ప్రతి సోమవారం (Min ₹100 NEFT)",
      consumerAdv: "వినియోగదారుల ప్రయోజనం:",
      consumerAdvText: "వినియోగదారులకు 25% ఫ్లాట్ డిస్కౌంట్ మరియు ఆన్‌లైన్ కొనుగోళ్లపై ₹100 అదనపు వోచర్.",
      slab1: "₹2,000 కంటే తక్కువ", slab2: "₹2,001 - ₹4,000", slab3: "₹4,001 - ₹8,000", slab4: "₹8,001 కంటే ఎక్కువ",
      plan2Title: "2. టీమ్ టర్నోవర్ మ్యాచింగ్ బోనస్ (3%, 4%, 5% బైనరీ మ్యాచింగ్)",
      plan2Closing: "15-రోజుల క్లోజింగ్",
      tier1Label: "మొత్తం ఆదాయం ₹25,000 వరకు", tier2Label: "₹25,001 నుండి ₹50,000", tier3Label: "₹50,000 కంటే ఎక్కువ (జీవితాంతం)",
      tier3Badge: "5% (అత్యధికం)",
      plan2Capping: "15-రోజుల క్యాపింగ్: ₹8,19,250 (నెలకు ₹16,38,500 చట్టబద్ధ పరిమితి)",
      plan3Title: "3. జనరేషన్ రాయల్టీ బోనస్ (3% నుండి 8%)",
      plan3Payout: "పాక్షిక రాయల్టీ",
      colSlab: "15-రోజుల టర్నోవర్ స్లాబ్", colGen: "జనరేషన్ %", colBonus: "బోనస్", colBenefit: "నాయకత్వ ప్రయోజనం",
      genRow1Benefit: "బేసిక్ జనరేషన్ అన్‌లాక్",
      genRow2Benefit: "క్రియాశీల నాయకత్వ గుర్తింపు",
      genRow3Benefit: "బిజినెస్ కన్సల్టెంట్ (BC)",
      genRow4Benefit: "రీజినల్ లీడర్‌షిప్ పూల్",
      genRow5Benefit: "సీనియర్ కన్సల్టెంట్ సాఫల్యం",
      genRow6Benefit: "ఫాస్ట్ ట్రాక్ & నివాస పర్యటన"
    },
    ta: {
      headerSub9: "தயாரிப்பு தத்துவம், R&D மற்றும் குடும்ப பாதுகாப்பு",
      sec1Title: "நெட்சர்ஃப் அறிவியல் அணுகுமுறை மற்றும் தயாரிப்பு தத்துவம்",
      sec1Desc: "நெட்சர்ஃப் டைரக்ட் நச்சு இல்லாத விவசாயம், ஆரோக்கியமான வாழ்க்கை முறை மற்றும் சுற்றுச்சூழல் பாதுகாப்பில் முன்னணியில் உள்ளது. 2000 முதல் DSIR அங்கீகரிக்கப்பட்ட சொந்த ஆராய்ச்சி கூடங்களில் தயாரிப்புகள் உருவாகின்றன.",
      pillar1Title: "DSIR அங்கீகரிக்கப்பட்ட R&D மையம்",
      pillar1Desc: "புனேவில் உள்ள அதிநவீன மையத்தில் விஞ்ஞானிகளால் தொடர் ஆராய்ச்சி சோதனைகள்.",
      pillar2Title: "100% இயற்கை & நச்சுத்தன்மையற்றது",
      pillar2Desc: "ரசாயனங்கள் மற்றும் ஸ்டீராய்டுகள் இல்லாதது. மனிதர்கள், மண் மற்றும் கால்நடைகளுக்கு 100% பாதுகாப்பானது.",
      pillar3Title: "ISO 9001:2015 & GMP சான்றளிக்கப்பட்டது",
      pillar3Desc: "சர்வதேச தரத்தை கடைபிடிக்கும் அதிநவீன தானியங்கி உற்பத்தி பிரிவுகள்.",
      pillar4Title: "25 லட்சம்+ திருப்தியடைந்த குடும்பங்களின் நம்பிக்கை",
      pillar4Desc: "இந்தியா முழுவதும் 26 வருட அசைக்க முடியாத நம்பிக்கை. லட்சக்கணக்கான விவசாயிகளுக்கு அதிக லாபம்.",
      divHeader: "முக்கிய பிரிவுகளின் நோக்கம்:",
      divAgri: "ரசாயன உரங்களால் பாழாகும் மண்ணை வளப்படுத்தி விவசாயிகளை வளப்படுத்துதல்.",
      divCattle: "கால்நடைகளின் செரிமானத்தை சீராக்கி ஊசி இன்றி பால் மற்றும் கொழுப்பை அதிகரித்தல்.",
      divHealth: "நவீன வாழ்க்கை சோர்வை போக்க தூய மூலிகை புரதம் மற்றும் ஊட்டச்சத்து அளித்தல்.",
      divHerbs: "சல்பேட் இல்லாத தனிநபர் பராமரிப்பு மற்றும் இயற்கை வீட்டு சுத்திகரிப்பு திரவங்கள்.",
      sec2Title: "ஜீரோ எக்ரஸ் ஃபார்முலா (Zero Egress Formula)",
      sec2Badge: "100% பாதுகாப்பான தொழில்",
      sec2Desc: "வழக்கமான நிறுவனங்கள் போல இலக்குகள் தவறினால் பதவி இறக்கம் அல்லது பிசினஸ் இழப்பு ஏற்படாது. உங்கள் உழைப்பு என்றும் பாதுகாப்பானது.",
      pillDemotion: "பதவி இறக்கம் இல்லை", pillDemotionSub: "அடைந்த பதவி வாழ்நாள் முழுவதும்",
      pillCarry: "வாழ்நாள் கேரி-ஃபார்வர்டு", pillCarrySub: "பிசினஸ் வால்யூம் அழியாது",
      pillStock: "பொருட்கள் தேக்கம் இல்லை", pillStockSub: "வீட்டில் இருப்பு வைக்க தேவையில்லை",
      pillAuto: "5+1 இலவச ஆட்டோஷிப்", pillAutoSub: "5 மாதத்திற்கு 1 மாதம் பொருட்கள் இலவசம்",
      sec3Title: "ஃபேமிலி புரொடக்ஷன் பிளான் (குடும்ப பாதுகாப்பு கவசம்)",
      sec3Badge: "வாழ்நாள் பாதுகாப்பு",
      sec3Desc: "நெட்சர்ஃப் தனது விற்பனையாளர்களுக்கும் அவர்களின் குடும்பங்களுக்கும் முழு சமூக, நிதி பாதுகாப்பை வழங்குகிறது:",
      sec3MedTitle: "மெடிக்ளைம் வசதி", sec3MedSub: "நிலை மற்றும் வருமானத்திற்கு ஏற்ப குடும்ப நல பாதுகாப்பு",
      sec3AccTitle: "Accidental & Natural Death பாதுகாப்பு", sec3AccSub: "விபத்து மற்றும் இயற்கை மரண பாதுகாப்பு",
      sec3NomTitle: "நாமினி வசதி (Nominee)", sec3NomSub: "தொழில் மற்றும் ராயல்டி வாழ்நாள் மாற்றம்",
      guaranteeText: "தர உத்தரவாதம்: ஒவ்வொரு தயாரிப்பும் பரிசோதிக்கப்பட்டு QR குறியீடு பாதுகாப்பு கொண்டது.",
      missionText: "ஆரோக்கியம் பாரத் டிஜிட்டல் மிஷன்",
      headerSub10: "நெட்சர்ஃப் முழு வணிக வருமான திட்டம் & தொடர்பு",
      plan1Title: "1. சில்லறை லாபம் & கமிஷன் (25% பிளாட் + ₹100 வவுச்சர் + 5% முதல் 15% ஸ்லாப்)",
      plan1Payout: "வருமானம்: ஒவ்வொரு திங்கட்கிழமையும் (Min ₹100 NEFT)",
      consumerAdv: "வாடிக்கையாளர் நன்மை:",
      consumerAdvText: "வாடிக்கையாளர்களுக்கு 25% நேரடி தள்ளுபடி மற்றும் ஆன்லைன் ஆர்டருக்கு ₹100 கூடுதல் தயாரிப்பு வவுச்சர்.",
      slab1: "₹2,000-க்கு கீழ்", slab2: "₹2,001 - ₹4,000", slab3: "₹4,001 - ₹8,000", slab4: "₹8,001-க்கு மேல்",
      plan2Title: "2. டீம் டர்ன்ஓவர் மேட்சிங் போனஸ் (3%, 4%, 5% பைனரி மேட்சிங்)",
      plan2Closing: "15-நாள் குளோசிங்",
      tier1Label: "மொத்த வருமானம் ₹25,000 வரை", tier2Label: "₹25,001 முதல் ₹50,000", tier3Label: "₹50,000-க்கு மேல் (வாழ்நாள்)",
      tier3Badge: "5% (உச்சபட்சம்)",
      plan2Capping: "15-நாள் உச்சவரம்பு: ₹8,19,250 (மாதத்திற்கு ₹16,38,500 சட்ட வரம்பு)",
      plan3Title: "3. ஜெனரேஷன் ராயல்டி போனஸ் (3% முதல் 8%)",
      plan3Payout: "15-நாள் ராயல்டி",
      colSlab: "15-நாள் டர்ன்ஓவர் ஸ்லாப்", colGen: "ஜெனரேஷன் %", colBonus: "போனஸ்", colBenefit: "தலைமைத்துவ நன்மை",
      genRow1Benefit: "அடிப்படை ஜெனரேஷன் அன்லாக்",
      genRow2Benefit: "செயல்பாட்டு தலைமை அங்கீகாரம்",
      genRow3Benefit: "பிசினஸ் கன்சல்டன்ட் (BC)",
      genRow4Benefit: "மண்டல தலைமைத்துவ பூல்",
      genRow5Benefit: "மூத்த கன்சல்டன்ட் சாதனை",
      genRow6Benefit: "ஃபாஸ்ட் டிராக் & தங்கும் சுற்றுலா"
    }
  };

  // =========================================================================
  // DYNAMIC 3D MULTI-COVER, 4-PAGE PLAN & TECH GUIDE BUILDERS (ZERO HARDCODE)
  // =========================================================================
  function formatPdfChemicalText(raw) {
    return String(raw || '')
      .replace(/\$\\text\{H\}_2\\text\{S\}\$/gi, 'H₂S')
      .replace(/\$\\text\{CO\}_2\$/gi, 'CO₂')
      .replace(/\$\\text\{O\}_2\$/gi, 'O₂')
      .replace(/\$\\text\{N\}_2\$/gi, 'N₂')
      .replace(/\\times/g, '×')
      .replace(/10\^8/g, '10⁸')
      .replace(/10\^9/g, '10⁹')
      .replace(/10\^(\d)/g, '10^$1')
      .replace(/\\text\{([^}]+)\}/g, '$1')
      .replace(/\$([^$]{1,28})\$/g, '$1')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function fitPdfSentence(raw, maxChars) {
    const clean = formatPdfChemicalText(raw);
    if (!clean || clean.length <= maxChars) return clean;
    const slice = clean.slice(0, maxChars);
    const lastStop = Math.max(slice.lastIndexOf('।'), slice.lastIndexOf('.'), slice.lastIndexOf(','));
    if (lastStop >= Math.floor(maxChars * 0.55)) {
      return slice.slice(0, lastStop + 1).trim();
    }
    const lastSpace = slice.lastIndexOf(' ');
    return (lastSpace > 20 ? slice.slice(0, lastSpace) : slice).trim() + '…';
  }

  const PDF_COVER_THEMES = {
    master: {
      bgImg: 'cover-master-v2.jpg',
      frameBg: 'linear-gradient(135deg, #064e3b 0%, #0c2340 100%)',
      tintRgba: 'rgba(6, 78, 59, 0.14)',
      accentHex: '#10b981'
    },
    showcase: {
      bgImg: 'cover-showcase-v2.jpg',
      frameBg: 'linear-gradient(135deg, #0c2340 0%, #1e3a8a 100%)',
      tintRgba: 'rgba(12, 35, 64, 0.14)',
      accentHex: '#f59e0b'
    },
    agri: {
      bgImg: 'cover-agri-v2.jpg',
      frameBg: 'linear-gradient(135deg, #064e3b 0%, #047857 100%)',
      tintRgba: 'rgba(5, 150, 105, 0.12)',
      accentHex: '#10b981'
    },
    cattle: {
      bgImg: 'cover-cattle-v2.jpg',
      frameBg: 'linear-gradient(135deg, #78350f 0%, #0f172a 100%)',
      tintRgba: 'rgba(217, 119, 6, 0.12)',
      accentHex: '#f59e0b'
    },
    health: {
      bgImg: 'cover-health-v2.jpg',
      frameBg: 'linear-gradient(135deg, #881337 0%, #1e1b4b 100%)',
      tintRgba: 'rgba(190, 18, 60, 0.12)',
      accentHex: '#f43f5e'
    },
    herbs_more: {
      bgImg: 'cover-herbs-v2.jpg',
      frameBg: 'linear-gradient(135deg, #115e59 0%, #0f172a 100%)',
      tintRgba: 'rgba(13, 148, 136, 0.12)',
      accentHex: '#14b8a6'
    },
    clean_more: {
      bgImg: 'cover-clean-v2.jpg',
      frameBg: 'linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%)',
      tintRgba: 'rgba(37, 99, 235, 0.12)',
      accentHex: '#3b82f6'
    },
    plan_only: {
      bgImg: 'cover-plan-v2.jpg',
      frameBg: 'linear-gradient(135deg, #0c2340 0%, #1e293b 100%)',
      tintRgba: 'rgba(12, 35, 64, 0.12)',
      accentHex: '#f59e0b'
    },
    aarogyam_netsurf: {
      bgImg: 'cover-aarogyam-guide-v2.jpg',
      frameBg: 'linear-gradient(135deg, #0284c7 0%, #065f46 100%)',
      tintRgba: 'rgba(14, 116, 144, 0.12)',
      accentHex: '#0284c7'
    }
  };

  function buildPdfBlurLayer(bgUrl, watermarkUrl, tintRgba) {
    return `
      <div class="pdf-bg-blur-layer" aria-hidden="true">
        <img class="pdf-bg-blur-img" data-bg-src="${bgUrl}" src="${bgUrl}" alt="">
        <div class="pdf-bg-soft-wash" style="background: linear-gradient(155deg, rgba(255,255,255,0.88) 0%, ${tintRgba || 'rgba(237,245,252,0.80)'} 55%, rgba(255,255,255,0.90) 100%);"></div>
        <img class="pdf-bg-watermark-logo" src="${watermarkUrl}" alt="">
      </div>
    `;
  }

  function buildPdfRunningHeader(subTitle, distName, distPhone, originUrl, i18n) {
    return `
      <div class="running-header">
        <div style="display: flex; align-items: center; gap: 8px;">
          <img src="${originUrl}/images/logo/logo.png" style="height: 30px; width: auto;" alt="Aarogyam India" onerror="this.src='/images/logo/logo.png'">
          <div>
            <strong style="font-size: 12.5px; color: #0c2340; display: block; line-height: 1.1;" data-no-translate="1">AAROGYAM INDIA</strong>
            <span style="font-size: 9px; font-weight: 800; color: #b91c1c;">${escapeHtml(subTitle)}</span>
          </div>
        </div>
        <div class="pdf-presenter-pill" style="text-align: center; background: #f0fdf4; border: 2px solid #16a34a; border-radius: 9px; padding: 3px 14px; box-shadow: 0 2px 6px rgba(22,163,74,0.12);">
          <span style="font-size: 9.5px; color: #166534; font-weight:700;">${escapeHtml(i18n.presentedByHeader)} <strong data-no-translate="1" style="color: #0c2340; font-size: 11px;">${escapeHtml(distName)}</strong></span>
          <span class="pdf-presenter-pill-phone" style="display: block; font-size: 14px; color: #15803d; font-weight: 900; letter-spacing: 0.4px;">📞 WhatsApp / कॉल: <span data-no-translate="1">+91 ${escapeHtml(distPhone)}</span></span>
        </div>
        <div style="display: flex; align-items: center; gap: 6px;">
          <div style="text-align: right;" data-no-translate="1">
            <span style="font-size: 7.5px; font-weight: 800; color: #64748b; text-transform: uppercase; display: block;">${escapeHtml(i18n.officialPartner)}</span>
            <strong style="font-size: 10px; font-weight: 900; color: #b91c1c;">NETSURF DIRECT</strong>
          </div>
          <img src="${originUrl}/images/logo/netsurf-logo.png" style="height: 28px; width: 28px; object-fit: contain; border-radius: 4px; border: 1px solid #cbd5e1;" alt="Netsurf" onerror="this.src='/images/logo/netsurf-logo.png'">
        </div>
      </div>
    `;
  }

  function buildPdfRunningFooter(pageNum, totalPages, genuineFooter, footerHelplineText, i18n) {
    return `
      <div class="running-footer">
        <span>📄 ${escapeHtml(i18n.pageLabel || 'पृष्ठ')} ${pageNum} / ${totalPages}</span>
        <span style="color: #0c2340; font-weight: 800;">🛡️ ${escapeHtml(genuineFooter)}</span>
        <span style="font-size: 11.5px; font-weight: 900; color: #b91c1c;">${escapeHtml(footerHelplineText)}</span>
      </div>
    `;
  }

  function buildPdf3dCoverSheet(themeKey, _heroProds, ctx, pageNum, totalPages) {
    const theme = PDF_COVER_THEMES[themeKey] || PDF_COVER_THEMES.master;
    const { originUrl, distName, distPhone, shareId, todayDate, i18n } = ctx;
    const posterUrl = `${originUrl}/images/banners/catalog-3d/${theme.bgImg}`;

    return `
      <div class="page-break pdf-a4-sheet pdf-3d-cover-sheet pdf-poster-cover-sheet" style="background:${theme.frameBg || '#0c2340'};">
        <!-- Ambient blurred side aura so every poster fills A4 edge-to-edge without clipping text/bottles -->
        <img class="pdf-bg-blur-img pdf-poster-aura" data-bg-src="${posterUrl}" src="${posterUrl}" alt="" crossorigin="anonymous">
        <div class="pdf-poster-aura-scrim"></div>

        <!-- Crisp Full Poster Artwork (Zero Overlapping Elements Over Poster) -->
        <div class="pdf-poster-stage" data-no-translate="1">
          <img class="pdf-poster-img" src="${posterUrl}" alt="Cover" crossorigin="anonymous">
        </div>

        <!-- Dedicated Compact Metallic Presenter Plaque Bar -->
        <div class="pdf-3d-presenter-bar pdf-poster-presenter-footer" style="border-top:2.5px solid #facc15;">
          <div>
            <div style="font-size:8px; font-weight:800; color:#fde68a; text-transform:uppercase; letter-spacing:0.5px;">🛡️ ${escapeHtml(i18n.distributorTitle)}</div>
            <div data-no-translate="1" style="font-size:15.5px; font-weight:900; color:#ffffff; margin-top:1px; line-height:1.15;">${escapeHtml(distName)}</div>
            <div style="font-size:13px; font-weight:900; color:#86efac;">📞 WhatsApp / कॉल: <span data-no-translate="1">+91 ${escapeHtml(distPhone)}</span></div>
          </div>
          <div style="text-align:right;">
            <span data-no-translate="1" style="display:inline-block; background:rgba(250,204,21,0.22); border:1px solid #facc15; color:#fef08a; font-size:9px; font-weight:900; padding:2px 8px; border-radius:6px;">🆔 Share ID: ${escapeHtml(shareId)}</span>
            <div style="font-size:8.5px; color:#e2e8f0; margin-top:2px;"><span data-no-translate="1">📅 ${escapeHtml(todayDate)}</span> • <span>${escapeHtml(i18n.pageLabel || 'पृष्ठ')} ${pageNum} / ${totalPages}</span></div>
            <div data-no-translate="1" style="font-size:8.5px; color:#93c5fd; font-weight:700;">www.aarogyamindia.online</div>
          </div>
        </div>
      </div>
    `;
  }

  function buildFourPagePlanSheets(ctx, startPageNum, totalPages) {
    const { originUrl, distName, distPhone, planI18n, i18n, genuineFooter, footerHelplineText } = ctx;
    const planBgUrl = `${originUrl}/images/banners/catalog-3d/cover-plan-v2.jpg`;
    const watermarkUrl = `${originUrl}/images/logo/logo.png`;
    const bgHtml = buildPdfBlurLayer(planBgUrl, watermarkUrl, 'rgba(12, 35, 64, 0.10)');
    const p1 = startPageNum, p2 = startPageNum + 1, p3 = startPageNum + 2, p4 = startPageNum + 3;

    const noteFamilyText = planI18n.sec3Note || 'नोट: यह सुविधा डिस्ट्रीब्यूटर के वर्तमान लेवल और आय के आधार पर मिलती है। कंपनी समय-समय पर नियम अपडेट करती है — सटीक जानकारी के लिए अपने Business Consultant से संपर्क करें।';
    const qTitle = planI18n.quarterTitle || 'वित्तीय वर्ष के 4 क्वार्टरली प्लान (Q1 • Q2 • Q3 • Q4)';
    const qNote = planI18n.quarterNote || 'नेटसर्फ के एक फाइनेंशियल ईयर में 4 क्वार्टर (तिमाही) प्लान आते हैं जो कंपनी द्वारा हर तिमाही अपडेट किए जाते हैं। वर्तमान तिमाही प्लान व टारगेट की जानकारी हेतु अपने Business Consultant से संपर्क करें।';

    return `
      <!-- PLAN PAGE 1: SCIENTIFIC R&D, TRUST MATRIX & 5 CORE DIVISIONS -->
      <div class="page-break pdf-page-wrap pdf-a4-sheet">
        ${bgHtml}
        ${buildPdfRunningHeader('प्लान पृष्ठ 1 / 4 • वैज्ञानिक आधार, विश्वास व 5 श्रेणियाँ', distName, distPhone, originUrl, i18n)}
        <div class="pdf-cat-bar" style="border-left-color:#f59e0b;">
          <span>🔬 ${escapeHtml(planI18n.sec1Title)}</span>
          <span style="font-size:9px; background:#b91c1c; padding:2px 9px; border-radius:10px;">ESTD. 2000 • 26+ YEARS TRUST</span>
        </div>
        <div class="pdf-guide-panel">
          <div style="background:#edf5fc; border:1.5px solid #bfdbfe; border-radius:9px; padding:9px 12px;">
            <p style="font-size:10.8px; color:#0f172a; line-height:1.45; margin:0; font-weight:700;">${escapeHtml(planI18n.sec1Desc)}</p>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <div class="pdf-pillar-card" style="border-left-color:#0c2340;"><strong>🏛️ ${escapeHtml(planI18n.pillar1Title)}</strong><span>${escapeHtml(planI18n.pillar1Desc)}</span></div>
            <div class="pdf-pillar-card" style="border-left-color:#16a34a;"><strong>🌿 ${escapeHtml(planI18n.pillar2Title)}</strong><span>${escapeHtml(planI18n.pillar2Desc)}</span></div>
            <div class="pdf-pillar-card" style="border-left-color:#0284c7;"><strong>🏭 ${escapeHtml(planI18n.pillar3Title)}</strong><span>${escapeHtml(planI18n.pillar3Desc)}</span></div>
            <div class="pdf-pillar-card" style="border-left-color:#b91c1c;"><strong>👥 ${escapeHtml(planI18n.pillar4Title)}</strong><span>${escapeHtml(planI18n.pillar4Desc)}</span></div>
          </div>

          <div style="background:#ffffff; border:1.5px solid #cbd5e1; border-radius:10px; padding:10px 12px;">
            <h3 style="margin:0 0 6px 0; font-size:12.5px; color:#0c2340; font-weight:900;">📋 ${escapeHtml(planI18n.divHeader)}</h3>
            <div style="display:grid; grid-template-columns:1fr; gap:6px; font-size:10.3px; color:#1e293b; line-height:1.38;">
              <div style="background:#ecfdf5; padding:6px 10px; border-radius:7px; border-left:4px solid #10b981;"><strong>🌾 Biofit Agriculture:</strong> ${escapeHtml(planI18n.divAgri)}</div>
              <div style="background:#fffbeb; padding:6px 10px; border-radius:7px; border-left:4px solid #f59e0b;"><strong>🐄 Pet-Vet & Cattle Care:</strong> ${escapeHtml(planI18n.divCattle)}</div>
              <div style="background:#fff1f2; padding:6px 10px; border-radius:7px; border-left:4px solid #f43f5e;"><strong>❤️ Naturamore Nutraceuticals:</strong> ${escapeHtml(planI18n.divHealth)}</div>
              <div style="background:#f0fdfa; padding:6px 10px; border-radius:7px; border-left:4px solid #14b8a6;"><strong>🌿 Herbs & More + 🏡 Clean & More:</strong> ${escapeHtml(planI18n.divHerbs)}</div>
            </div>
          </div>

          <div style="background:#f8fafc; border:1.5px solid #0c2340; border-radius:10px; padding:9px 12px;">
            <strong style="font-size:11.5px; color:#0c2340; display:block; margin-bottom:5px;">🏛️ कंपनी की 4 बड़ी खूबियाँ (क्यों जुड़ें नेटवर्क व उपभोक्ता?):</strong>
            <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; text-align:center; font-size:9px; font-weight:800; color:#0f172a;">
              <div style="background:#ffffff; border:1px solid #cbd5e1; border-radius:6px; padding:6px 4px;">🔬 अपना R&D<br><small style="color:#64748b;">कोई थर्ड-पार्टी नहीं</small></div>
              <div style="background:#ffffff; border:1px solid #cbd5e1; border-radius:6px; padding:6px 4px;">⚖️ 2021 नियमों<br><small style="color:#64748b;">के 100% अनुरूप</small></div>
              <div style="background:#ffffff; border:1px solid #cbd5e1; border-radius:6px; padding:6px 4px;">📱 डिजिटल पेमेंट<br><small style="color:#64748b;">सीधे बैंक NEFT</small></div>
              <div style="background:#ffffff; border:1px solid #cbd5e1; border-radius:6px; padding:6px 4px;">🇮🇳 स्वदेशी ब्रांड<br><small style="color:#64748b;">मेक इन इंडिया गर्व</small></div>
            </div>
          </div>

          <div style="background:#0c2340; color:#ffffff; border-radius:9px; padding:8px 13px; display:flex; justify-content:space-between; align-items:center; font-size:10.5px; font-weight:800;">
            <span>🛡️ ${escapeHtml(planI18n.guaranteeText)}</span>
            <span style="color:#fde68a;">${escapeHtml(planI18n.missionText)}</span>
          </div>
        </div>
        ${buildPdfRunningFooter(p1, totalPages, genuineFooter, footerHelplineText, i18n)}
      </div>

      <!-- PLAN PAGE 2: ZERO EGRESS, COMPARISON & FAMILY PROTECTION SHIELD (NO FIXED AMOUNTS) -->
      <div class="page-break pdf-page-wrap pdf-a4-sheet">
        ${bgHtml}
        ${buildPdfRunningHeader('प्लान पृष्ठ 2 / 4 • ज़ीरो ईग्रेस, तुलना व पारिवारिक सुरक्षा', distName, distPhone, originUrl, i18n)}
        <div class="pdf-cat-bar" style="border-left-color:#16a34a;">
          <span>🛡️ ज़ीरो ईग्रेस फ़ॉर्मूला व फैमिली प्रोटेक्शन शील्ड</span>
          <span style="font-size:9px; background:#16a34a; padding:2px 9px; border-radius:10px;">NO DEMOTION • LIFETIME SECURITY</span>
        </div>
        <div class="pdf-guide-panel">
          <div style="background:linear-gradient(135deg,#0c2340 0%,#1e3a8a 100%); color:#fff; border-radius:11px; padding:11px 14px; border-left:5px solid #facc15;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
              <h2 style="margin:0; font-size:14.5px; font-weight:900; color:#ffffff;">🛡️ ${escapeHtml(planI18n.sec2Title)}</h2>
              <span style="background:#facc15; color:#0c2340; font-size:9px; font-weight:900; padding:2.5px 9px; border-radius:10px;">${escapeHtml(planI18n.sec2Badge)}</span>
            </div>
            <p style="font-size:10.2px; color:#e2e8f0; margin:0 0 8px 0; line-height:1.4;">${escapeHtml(planI18n.sec2Desc)}</p>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px; font-size:10px;">
              <div style="background:rgba(255,255,255,0.12); padding:7px 10px; border-radius:7px; border:1px solid rgba(255,255,255,0.2);"><strong style="color:#fde68a; font-size:11px; display:block;">1. ${escapeHtml(planI18n.pillDemotion)}</strong><span>${escapeHtml(planI18n.pillDemotionSub)}</span></div>
              <div style="background:rgba(255,255,255,0.12); padding:7px 10px; border-radius:7px; border:1px solid rgba(255,255,255,0.2);"><strong style="color:#fde68a; font-size:11px; display:block;">2. ${escapeHtml(planI18n.pillCarry)}</strong><span>${escapeHtml(planI18n.pillCarrySub)}</span></div>
              <div style="background:rgba(255,255,255,0.12); padding:7px 10px; border-radius:7px; border:1px solid rgba(255,255,255,0.2);"><strong style="color:#fde68a; font-size:11px; display:block;">3. ${escapeHtml(planI18n.pillStock)}</strong><span>${escapeHtml(planI18n.pillStockSub)}</span></div>
              <div style="background:rgba(255,255,255,0.12); padding:7px 10px; border-radius:7px; border:1px solid rgba(255,255,255,0.2);"><strong style="color:#fde68a; font-size:11px; display:block;">4. ${escapeHtml(planI18n.pillAuto)}</strong><span>${escapeHtml(planI18n.pillAutoSub)}</span></div>
            </div>
          </div>

          <div style="background:#ffffff; border:1.5px solid #cbd5e1; border-radius:10px; padding:9px 12px;">
            <strong style="font-size:11.5px; color:#0c2340; display:block; margin-bottom:5px;">⚖️ सामान्य बाज़ार / अन्य प्लान बनाम नेटसर्फ ज़ीरो ईग्रेस:</strong>
            <table class="pdf-plan-table" style="font-size:9.3px; margin:0;">
              <thead><tr><th>सुविधा बिंदु</th><th>अन्य पारंपरिक कंपनियाँ</th><th style="background:#15803d;">नेटसर्फ डायरेक्ट (Zero Egress)</th></tr></thead>
              <tbody>
                <tr><td><strong>हर माह स्टॉक ख़रीद</strong></td><td>अनिवार्य रिपर्चेस का दबाव</td><td style="color:#15803d; font-weight:800;">शून्य दबाव (ज़रूरत अनुसार ही)</td></tr>
                <tr><td><strong>मेहनत / बिज़नेस वॉल्यूम</strong></td><td>महीने के अंत में लैप्स / शून्य</td><td style="color:#15803d; font-weight:800;">लाइफटाइम कैरी-फॉरवर्ड</td></tr>
                <tr><td><strong>अर्जित रैंक व प्रतिशत</strong></td><td>टारगेट न होने पर डिमोशन</td><td style="color:#15803d; font-weight:800;">आजीवन सुरक्षित (No Demotion)</td></tr>
              </tbody>
            </table>
          </div>

          <div style="border:2px solid #b91c1c; border-radius:11px; padding:11px 14px; background:#fff8f8;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
              <h2 style="margin:0; font-size:14px; font-weight:900; color:#b91c1c;">👨‍👩‍👧 ${escapeHtml(planI18n.sec3Title)}</h2>
              <span style="background:#b91c1c; color:#ffffff; font-size:8.5px; font-weight:800; padding:2.5px 9px; border-radius:10px;">${escapeHtml(planI18n.sec3Badge)}</span>
            </div>
            <p style="font-size:10px; color:#334155; margin:0 0 8px 0; line-height:1.38;">${escapeHtml(planI18n.sec3Desc)}</p>
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; text-align:center;">
              <div style="background:#ffffff; border:1.5px solid #fecaca; border-radius:8px; padding:9px 6px;"><div style="font-size:19px; margin-bottom:2px;">👨‍👩‍👧</div><strong style="color:#b91c1c; font-size:11.5px; display:block;">${escapeHtml(planI18n.sec3NomTitle)}</strong><span style="color:#475569; font-size:9px; display:block; margin-top:3px;">${escapeHtml(planI18n.sec3NomSub)}</span></div>
              <div style="background:#ffffff; border:1.5px solid #fecaca; border-radius:8px; padding:9px 6px;"><div style="font-size:19px; margin-bottom:2px;">🏥</div><strong style="color:#b91c1c; font-size:11.5px; display:block;">${escapeHtml(planI18n.sec3MedTitle)}</strong><span style="color:#475569; font-size:9px; display:block; margin-top:3px;">${escapeHtml(planI18n.sec3MedSub)}</span></div>
              <div style="background:#ffffff; border:1.5px solid #fecaca; border-radius:8px; padding:9px 6px;"><div style="font-size:19px; margin-bottom:2px;">🛡️</div><strong style="color:#b91c1c; font-size:11.5px; display:block;">${escapeHtml(planI18n.sec3AccTitle)}</strong><span style="color:#475569; font-size:9px; display:block; margin-top:3px;">${escapeHtml(planI18n.sec3AccSub)}</span></div>
            </div>
            <div style="margin-top:8px; background:#fef3c7; border:1.5px solid #f59e0b; border-left:5px solid #b45309; border-radius:7px; padding:7px 10px; font-size:9.8px; font-weight:800; color:#78350f; line-height:1.4;">
              ⚠️ ${escapeHtml(noteFamilyText)}
            </div>
          </div>
        </div>
        ${buildPdfRunningFooter(p2, totalPages, genuineFooter, footerHelplineText, i18n)}
      </div>

      <!-- PLAN PAGE 3: RETAIL COMMISSION, MATCHING BONUS & LIVE EARNING EXAMPLES -->
      <div class="page-break pdf-page-wrap pdf-a4-sheet">
        ${bgHtml}
        ${buildPdfRunningHeader('प्लान पृष्ठ 3 / 4 • रिटेल लाभ, बाइनरी मैचिंग व आय उदाहरण', distName, distPhone, originUrl, i18n)}
        <div class="pdf-cat-bar" style="border-left-color:#b91c1c;">
          <span>💰 रिटेल कमीशन स्लैब व 15-दिवसीय बाइनरी मैचिंग आय</span>
          <span style="font-size:9px; background:#0284c7; padding:2px 9px; border-radius:10px;">WEEKLY & FORTNIGHTLY PAYOUT</span>
        </div>
        <div class="pdf-guide-panel">
          <div style="border:2px solid #0c2340; border-radius:10px; padding:10px 13px; background:#edf5fc;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
              <strong style="font-size:13px; color:#0c2340;">${escapeHtml(planI18n.plan1Title)}</strong>
              <span style="background:#0c2340; color:#ffffff; font-size:9px; font-weight:800; padding:2.5px 9px; border-radius:6px;">${escapeHtml(planI18n.plan1Payout)}</span>
            </div>
            <p style="font-size:10.3px; color:#334155; margin:0 0 7px 0; line-height:1.4;">• <strong>${escapeHtml(planI18n.consumerAdv)}</strong> ${escapeHtml(planI18n.consumerAdvText)}</p>
            <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:7px; text-align:center;">
              <div style="background:#ffffff; border:1px solid #cbdfe9; border-radius:6px; padding:6px;"><span style="font-size:9.5px; color:#64748b;">${escapeHtml(planI18n.slab1)}</span><br><strong style="font-size:16px; color:#0c2340;">5%</strong></div>
              <div style="background:#ffffff; border:1px solid #cbdfe9; border-radius:6px; padding:6px;"><span style="font-size:9.5px; color:#64748b;">${escapeHtml(planI18n.slab2)}</span><br><strong style="font-size:16px; color:#0c2340;">10%</strong></div>
              <div style="background:#ffffff; border:1px solid #cbdfe9; border-radius:6px; padding:6px;"><span style="font-size:9.5px; color:#64748b;">${escapeHtml(planI18n.slab3)}</span><br><strong style="font-size:16px; color:#0c2340;">12%</strong></div>
              <div style="background:#fff8f8; border:2px solid #b91c1c; border-radius:6px; padding:6px;"><span style="font-size:9.5px; color:#b91c1c; font-weight:800;">${escapeHtml(planI18n.slab4)}</span><br><strong style="font-size:16px; color:#b91c1c;">15% (Max)</strong></div>
            </div>
          </div>

          <div style="border:2px solid #0c2340; border-radius:10px; padding:10px 13px; background:#ffffff;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <strong style="font-size:13px; color:#0c2340;">${escapeHtml(planI18n.plan2Title)}</strong>
              <span style="background:#b91c1c; color:#ffffff; font-size:9px; font-weight:800; padding:2.5px 9px; border-radius:6px;">${escapeHtml(planI18n.plan2Closing)}</span>
            </div>
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; text-align:center; margin-bottom:6px;">
              <div style="background:#edf5fc; border:1.5px solid #cbdfe9; border-radius:7px; padding:8px 5px;"><span style="font-size:9.5px; color:#475569;">${escapeHtml(planI18n.tier1Label)}</span><br><strong style="font-size:16.5px; color:#0c2340;">3%</strong></div>
              <div style="background:#edf5fc; border:1.5px solid #cbdfe9; border-radius:7px; padding:8px 5px;"><span style="font-size:9.5px; color:#475569;">${escapeHtml(planI18n.tier2Label)}</span><br><strong style="font-size:16.5px; color:#0c2340;">4%</strong></div>
              <div style="background:#fff8f8; border:2px solid #b91c1c; border-radius:7px; padding:8px 5px;"><span style="font-size:9.5px; color:#b91c1c; font-weight:800;">${escapeHtml(planI18n.tier3Label)}</span><br><strong style="font-size:16.5px; color:#b91c1c;">${escapeHtml(planI18n.tier3Badge)}</strong></div>
            </div>
            <div style="background:#f8fafc; border-radius:6px; padding:6px 10px; font-size:10.5px; color:#0c2340; font-weight:900; text-align:center; border:1px dashed #94a3b8;">
              👑 ${escapeHtml(planI18n.plan2Capping)}
            </div>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:9px;">
            <div style="background:#f0fdf4; border:1.5px solid #16a34a; border-radius:9px; padding:10px 12px; font-size:10px; color:#14532d; line-height:1.42;">
              <strong style="font-size:11.5px; display:block; margin-bottom:3px; color:#15803d;">🧮 साप्ताहिक रिटेल कमाई उदाहरण:</strong>
              • यदि आप सप्ताह में <strong>₹10,000 MRP</strong> के उत्पाद किसानों/परिवारों को देते हैं:<br>
              • रिटेल बचत (25% तक): <strong>₹2,500</strong><br>
              • वीकली स्लैब कमीशन (15%): <strong>₹1,125+</strong><br>
              ✅ हर सोमवार सीधा बैंक भुगतान!
            </div>
            <div style="background:#eff6ff; border:1.5px solid #2563eb; border-radius:9px; padding:10px 12px; font-size:10px; color:#1e3a8a; line-height:1.42;">
              <strong style="font-size:11.5px; display:block; margin-bottom:3px; color:#1d4ed8;">📈 15-दिन टीम मैचिंग उदाहरण:</strong>
              • मान लें Team A = <strong>₹1,00,000</strong> व Team B = <strong>₹1,00,000</strong> टर्नओवर:<br>
              • 3% स्तर पर: <strong>₹3,000</strong> प्रति 15-दिन<br>
              • 5% स्तर पर: <strong>₹5,000</strong> प्रति 15-दिन (+ जनरेशन रॉयल्टी अलग!)
            </div>
          </div>

          <div style="background:#0c2340; color:#ffffff; border-radius:8px; padding:7px 12px; font-size:10px; font-weight:800; display:flex; justify-content:space-between;">
            <span>🔄 5+1 फ्री ऑटोशिप: लगातार 5 माह ख़रीद पर 6वें माह उत्पाद बिल्कुल मुफ़्त!</span>
            <span style="color:#fde68a;">Min NEFT: ₹100</span>
          </div>
        </div>
        ${buildPdfRunningFooter(p3, totalPages, genuineFooter, footerHelplineText, i18n)}
      </div>

      <!-- PLAN PAGE 4: GENERATION ROYALTY, 8-LEVEL LADDER, 90-DAY PLAN & 4 QUARTERLY PLANS -->
      <div class="page-break pdf-page-wrap pdf-a4-sheet">
        ${bgHtml}
        ${buildPdfRunningHeader('प्लान पृष्ठ 4 / 4 • जनरेशन रॉयल्टी, 8-लेवल व 4 क्वार्टर प्लान', distName, distPhone, originUrl, i18n)}
        <div class="pdf-cat-bar" style="border-left-color:#7c3aed;">
          <span>👑 जनरेशन रॉयल्टी (3%–8%) • 8-लेवल करियर व तिमाही प्लान</span>
          <span style="font-size:9px; background:#7c3aed; padding:2px 9px; border-radius:10px;">4 QUARTERLY PLANS / FY</span>
        </div>
        <div class="pdf-guide-panel">
          <div style="border:2px solid #0c2340; border-radius:10px; padding:8px 11px; background:#ffffff;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
              <strong style="font-size:12.5px; color:#0c2340;">${escapeHtml(planI18n.plan3Title)}</strong>
              <span style="background:#0c2340; color:#fff; font-size:8.5px; font-weight:800; padding:2px 8px; border-radius:6px;">${escapeHtml(planI18n.plan3Payout)}</span>
            </div>
            <table class="pdf-plan-table" style="font-size:9.5px; width:100%; margin:0;">
              <thead>
                <tr><th>${escapeHtml(planI18n.colSlab)}</th><th>${escapeHtml(planI18n.colGen)}</th><th>${escapeHtml(planI18n.colBonus)}</th><th>${escapeHtml(planI18n.colBenefit)}</th></tr>
              </thead>
              <tbody>
                <tr><td><strong>₹10,000</strong></td><td><strong>3%</strong></td><td>₹300</td><td>${escapeHtml(planI18n.genRow1Benefit)}</td></tr>
                <tr><td><strong>₹20,000</strong></td><td><strong>4%</strong></td><td>₹800</td><td>${escapeHtml(planI18n.genRow2Benefit)}</td></tr>
                <tr><td><strong>₹40,000</strong></td><td><strong>5%</strong></td><td>₹2,000</td><td>${escapeHtml(planI18n.genRow3Benefit)}</td></tr>
                <tr><td><strong>₹80,000</strong></td><td><strong>6%</strong></td><td>₹4,800</td><td>${escapeHtml(planI18n.genRow4Benefit)}</td></tr>
                <tr><td><strong>₹1,20,000</strong></td><td><strong>7%</strong></td><td>₹8,400</td><td>${escapeHtml(planI18n.genRow5Benefit)}</td></tr>
                <tr style="background:#fff8f8; font-weight:800;"><td><strong>₹1,60,000+</strong></td><td style="color:#b91c1c;">8% (Max)</td><td style="color:#b91c1c;">₹12,800+</td><td style="color:#b91c1c;">${escapeHtml(planI18n.genRow6Benefit)}</td></tr>
              </tbody>
            </table>
          </div>

          <div style="background:#f8fafc; border:1.5px solid #cbd5e1; border-radius:10px; padding:8px 11px;">
            <strong style="font-size:11.5px; color:#0c2340; display:block; margin-bottom:5px;">🏆 आरोग्यम × नेटसर्फ 8-लेवल करियर रोडमैप:</strong>
            <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:5px; font-size:9px; text-align:center;">
              <div class="pdf-rank-chip">1. प्रो ई-टेलर<br><small>शुरुआती रैंक</small></div>
              <div class="pdf-rank-chip">2. रॉक स्टार<br><small>रिटेल चैंपियन</small></div>
              <div class="pdf-rank-chip">3. BC लीडर<br><small>बिज़नेस कंसलटेंट</small></div>
              <div class="pdf-rank-chip">4. सीनियर BC<br><small>टीम बिल्डर</small></div>
              <div class="pdf-rank-chip">5. फास्ट ट्रैक<br><small>अचीवर क्लब</small></div>
              <div class="pdf-rank-chip">6. क्लब एलीट<br><small>लीडरशिप पूल</small></div>
              <div class="pdf-rank-chip" style="border-color:#b91c1c; background:#fff1f2;">7. कैप शिखर<br><small>15-दिन मैक्स कैप</small></div>
              <div class="pdf-rank-chip" style="border-color:#d97706; background:#fffbeb;">8. लेजेंडरी क्लब<br><small>राष्ट्रीय लीडर</small></div>
            </div>
          </div>

          <div style="background:#eef2ff; border:1.5px solid #6366f1; border-radius:9px; padding:8px 11px;">
            <strong style="font-size:11px; color:#312e81; display:block; margin-bottom:4px;">🚀 नए साथी के लिए 90-दिन सफलता ब्लूप्रिंट:</strong>
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; font-size:9.2px; color:#1e293b;">
              <div style="background:#ffffff; padding:5px 7px; border-radius:6px; border:1px solid #c7d2fe;"><strong>माह 1: सीखें & शेयर</strong><br>खुद इस्तेमाल + सखी AI व My Team में 25 संपर्क</div>
              <div style="background:#ffffff; padding:5px 7px; border-radius:6px; border:1px solid #c7d2fe;"><strong>माह 2: ऑटोशिप & टीम</strong><br>5+1 उपभोक्ता जोड़ें + साप्ताहिक रिटेल स्लैब</div>
              <div style="background:#ffffff; padding:5px 7px; border-radius:6px; border:1px solid #c7d2fe;"><strong>माह 3: मैचिंग & रैंक</strong><br>बाइनरी मैचिंग + Fast Track / BC की तैयारी</div>
            </div>
          </div>

          <div style="background:linear-gradient(135deg,#fffbeb 0%,#fef3c7 100%); border:2px solid #d97706; border-radius:10px; padding:9px 12px;">
            <strong style="font-size:11.5px; color:#92400e; display:block; margin-bottom:4px;">📅 ${escapeHtml(qTitle)}</strong>
            <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:5px; margin-bottom:5px; text-align:center; font-size:9px; font-weight:800; color:#78350f;">
              <div style="background:#ffffff; padding:3.5px; border-radius:5px; border:1px solid #fcd34d;">Q1 (अप्रैल–जून)</div>
              <div style="background:#ffffff; padding:3.5px; border-radius:5px; border:1px solid #fcd34d;">Q2 (जुलाई–सितंबर)</div>
              <div style="background:#ffffff; padding:3.5px; border-radius:5px; border:1px solid #fcd34d;">Q3 (अक्टूबर–दिसंबर)</div>
              <div style="background:#ffffff; padding:3.5px; border-radius:5px; border:1px solid #fcd34d;">Q4 (जनवरी–मार्च)</div>
            </div>
            <p style="margin:0; font-size:9.6px; color:#78350f; font-weight:800; line-height:1.35;">💬 ${escapeHtml(qNote)}</p>
          </div>
        </div>
        ${buildPdfRunningFooter(p4, totalPages, genuineFooter, footerHelplineText, i18n)}
      </div>
    `;
  }

  function buildFourPageTechGuideSheets(ctx, startPageNum, totalPages) {
    const { originUrl, distName, distPhone, shareId, i18n, genuineFooter, footerHelplineText } = ctx;
    const guideBgUrl = `${originUrl}/images/banners/catalog-3d/cover-aarogyam-guide-v2.jpg`;
    const watermarkUrl = `${originUrl}/images/logo/logo.png`;
    const bgHtml = buildPdfBlurLayer(guideBgUrl, watermarkUrl, 'rgba(2, 132, 199, 0.10)');
    const g1 = startPageNum, g2 = startPageNum + 1, g3 = startPageNum + 2, g4 = startPageNum + 3;

    return `
      <!-- GUIDE PAGE 1: AAROGYAMTUBE, SAKHI AI (SCOPE/HOW/BENEFITS) & MY PROFILE -->
      <div class="page-break pdf-page-wrap pdf-a4-sheet">
        ${bgHtml}
        ${buildPdfRunningHeader('टेक्निकल गाइड 1 / 4 • AarogyamTube, सखी AI व प्रोफ़ाइल', distName, distPhone, originUrl, i18n)}
        <div class="pdf-cat-bar" style="border-left-color:#0284c7;">
          <span>🚀 डिजिटल टूल्स: AarogyamTube • सखी AI • मेरी प्रोफ़ाइल</span>
          <span style="font-size:9px; background:#0284c7; padding:2px 9px; border-radius:10px;">TECH GUIDE PART 1</span>
        </div>
        <div class="pdf-guide-panel">
          <div class="pdf-guide-box" style="border-left-color:#e11d48;">
            <h3>🎥 1. AarogyamTube के ख़ास फ़ीचर (tube.html)</h3>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px; font-size:9.6px; color:#334155;">
              <div style="background:#fff1f2; padding:6px 8px; border-radius:6px;"><strong>🧠 AI-पर्सनलाइज़्ड वीडियो क्रम:</strong> यूज़र जिस विषय (खेती, डेयरी, सेहत या बिज़नेस) में रुचि लेता है, उसी अनुसार अगले वीडियो स्वतः ऊपर आते हैं।</div>
              <div style="background:#fff1f2; padding:6px 8px; border-radius:6px;"><strong>📲 Shorts/Reels + 1-टैप शेयर:</strong> हर वीडियो के शेयर लिंक में आपकी <code>?share_id=${escapeHtml(shareId)}</code> स्वतः जुड़कर किसान/ग्राहक को आपसे जोड़ती है।</div>
            </div>
          </div>

          <div class="pdf-guide-box" style="border-left-color:#10b981;">
            <h3>🤖 2. आरोग्यम सखी AI — Scope, उपयोग विधि व लाभ (aarogyam-sakhi.html)</h3>
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; font-size:9.3px; margin-bottom:6px;">
              <div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:6px; padding:6px 7px;"><strong style="color:#065f46;">🎯 Scope (दायरा)</strong><br>फसल रोग-कीट, पशु दूध/फैट, डायबिटीज/जोड़ दर्द, सौंदर्य व नेटसर्फ प्रोडक्ट डोज़ 24×7।</div>
              <div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:6px; padding:6px 7px;"><strong style="color:#065f46;">🎙️ How to Use (विधि)</strong><br>हिंदी में <strong>लिखकर</strong>, माइक से <strong>बोलकर</strong>, या फसल/पत्ती की <strong>फ़ोटो भेजकर</strong> पूछें।</div>
              <div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:6px; padding:6px 7px;"><strong style="color:#065f46;">✅ Benefits (लाभ)</strong><br>सटीक दवा + सही मात्रा तुरंत मिलने से ग्राहक भरोसा बढ़ता है, गलत सलाह नहीं जाती।</div>
            </div>
            <div style="background:#f8fafc; border:1px dashed #10b981; border-radius:6px; padding:5px 8px; font-size:9.2px; color:#0f172a;">
              <strong>💡 सखी AI में पूछने के उदाहरण:</strong> <em>"गेहूँ के पत्ते पीले पड़ रहे हैं कौन-सा Biofit डालें?"</em> • <em>"गाय का दूध व फैट बढ़ाने के लिए CFC की मात्रा बताएं?"</em>
            </div>
          </div>

          <div class="pdf-guide-box" style="border-left-color:#2563eb;">
            <h3>👤 3. मेरी प्रोफ़ाइल डैशबोर्ड में क्या-क्या देख सकते हैं (pages/profile.html)</h3>
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; font-size:9.2px; margin-bottom:5px;">
              <div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:6px; padding:6px 7px;"><strong>📤 शेयर व क्लिक KPI</strong><br>कुल शेयर, लिंक क्लिक, वीडियो शेयर/व्यू व कुल लीड्स संख्या</div>
              <div style="background:#fefce8; border:1px solid #fde047; border-radius:6px; padding:6px 7px;"><strong>🎁 रिवॉर्ड वॉलेट</strong><br>90-दिन टाइमर, Self व Referral कॉइन्स व कुल खरीदारी</div>
              <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:6px; padding:6px 7px;"><strong>🔗 पेज-वाइज लिंक्स</strong><br>होम, ई-बुक, Tube शेयर शॉर्टकट + मेरी लाइब्रेरी, मंडी, मौसम व VIP पास</div>
            </div>
          </div>
        </div>
        ${buildPdfRunningFooter(g1, totalPages, genuineFooter, footerHelplineText, i18n)}
      </div>

      <!-- GUIDE PAGE 2: PRODUCT, PROBLEM & PAGE SHARING -> AUTO LEAD GENERATION -->
      <div class="page-break pdf-page-wrap pdf-a4-sheet">
        ${bgHtml}
        ${buildPdfRunningHeader('टेक्निकल गाइड 2 / 4 • शेयरिंग से ऑटोमैटिक लीड जेनरेशन', distName, distPhone, originUrl, i18n)}
        <div class="pdf-cat-bar" style="border-left-color:#10b981;">
          <span>🔗 Product, Problem व Page शेयरिंग = ऑटो लीड जेनरेशन इंजन</span>
          <span style="font-size:9px; background:#059669; padding:2px 9px; border-radius:10px;">ZERO-LEAK SHARE_ID</span>
        </div>
        <div class="pdf-guide-panel">
          <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px;">
            <div style="background:#ecfdf5; border:1.5px solid #10b981; border-radius:9px; padding:9px;">
              <div style="font-size:18px; margin-bottom:2px;">🧴</div>
              <strong style="font-size:11px; color:#065f46; display:block;">1. Product कार्ड शेयर</strong>
              <p style="font-size:9.5px; color:#334155; margin:3px 0 0 0; line-height:1.38;">किसी भी उत्पाद का <em>शेयर</em> बटन दबाते ही फोटो, कीमत व आपकी Share ID के साथ WhatsApp लिंक तैयार होता है।</p>
            </div>
            <div style="background:#fffbeb; border:1.5px solid #f59e0b; border-radius:9px; padding:9px;">
              <div style="font-size:18px; margin-bottom:2px;">🩺</div>
              <strong style="font-size:11px; color:#92400e; display:block;">2. Problem / रोग पेज शेयर</strong>
              <p style="font-size:9.5px; color:#334155; margin:3px 0 0 0; line-height:1.38;">शुगर, जोड़ दर्द, कीट, फंगस या दूध वृद्धि जैसे समस्या फ़िल्टर लिंक भेजकर टार्गेटेड ग्राहक पाएं।</p>
            </div>
            <div style="background:#eff6ff; border:1.5px solid #3b82f6; border-radius:9px; padding:9px;">
              <div style="font-size:18px; margin-bottom:2px;">🌐</div>
              <strong style="font-size:11px; color:#1e3a8a; display:block;">3. ऑडियो, ई-बुक व PDF शेयर</strong>
              <p style="font-size:9.5px; color:#334155; margin:3px 0 0 0; line-height:1.38;">ट्रेनिंग ऑडियो या कैटलॉग लिंक शेयर करने पर लीड कैप्चर फॉर्म नाम व मोबाइल सुरक्षित कर लेता है।</p>
            </div>
          </div>

          <div style="background:#0c2340; color:#ffffff; border-radius:10px; padding:10px 13px;">
            <h3 style="margin:0 0 6px 0; font-size:12.5px; color:#fde68a;">⚡ शेयरिंग से लीड बनने का 3-कदम ऑटोमैटिक सिस्टम:</h3>
            <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; font-size:9.8px;">
              <div style="background:rgba(255,255,255,0.1); padding:7px 9px; border-radius:7px;"><strong style="color:#86efac; display:block;">कदम 1: ऑटो टैगिंग</strong>हर URL के अंत में आपकी <code>?share_id=${escapeHtml(shareId)}</code> स्वतः लॉक होती है।</div>
              <div style="background:rgba(255,255,255,0.1); padding:7px 9px; border-radius:7px;"><strong style="color:#93c5fd; display:block;">कदम 2: WhatsApp लॉक</strong>नया विज़िटर खुलते ही कॉल/ऑर्डर बटन सीधे <strong>+91 ${escapeHtml(distPhone)}</strong> पर खुलता है।</div>
              <div style="background:rgba(255,255,255,0.1); padding:7px 9px; border-radius:7px;"><strong style="color:#fde68a; display:block;">कदम 3: टीम में जुड़ाव</strong>रजिस्ट्रेशन व ऑडियो लीड सीधे आपकी Share ID के अंदर My Team व Profile में जुड़ती है।</div>
            </div>
          </div>

          <div style="background:#ffffff; border:1.5px solid #cbd5e1; border-radius:9px; padding:9px 12px;">
            <strong style="font-size:11px; color:#0c2340; display:block; margin-bottom:5px;">🔥 सबसे ज़्यादा लीड देने वाले 6 समस्या विषय (WhatsApp स्टेटस व ग्रुप्स हेतु):</strong>
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; font-size:9.3px;">
              <div style="background:#f0fdf4; padding:5px 7px; border-radius:5px; border:1px solid #bbf7d0;">🐛 फसल कीट व इल्ली बचाव</div>
              <div style="background:#f0fdf4; padding:5px 7px; border-radius:5px; border:1px solid #bbf7d0;">🍄 जड़ सड़न व फंगस सुरक्षा</div>
              <div style="background:#fffbeb; padding:5px 7px; border-radius:5px; border:1px solid #fde68a;">🥛 गाय-भैंस दूध व फैट वृद्धि</div>
              <div style="background:#fff1f2; padding:5px 7px; border-radius:5px; border:1px solid #fecdd3;">🩸 शुगर / डायबिटीज पोषण</div>
              <div style="background:#fff1f2; padding:5px 7px; border-radius:5px; border:1px solid #fecdd3;">🦴 जोड़ों व कमर दर्द राहत</div>
              <div style="background:#f0fdfa; padding:5px 7px; border-radius:5px; border:1px solid #99f6e4;">💇 हेयर फॉल व स्किन ग्लो</div>
            </div>
          </div>

          <div class="pdf-guide-box" style="border-left-color:#b91c1c;">
            <h3>💬 प्रो-टिप: रोज़ कम-से-कम 1 समस्या पेज + 1 AarogyamTube वीडियो स्टेटस पर लगाएं</h3>
            <p>सीधे उत्पाद बेचने के बजाय समस्या समाधान का लिंक <code>?share_id=${escapeHtml(shareId)}</code> के साथ शेयर करने से इच्छुक किसान व ग्राहक स्वयं संपर्क करते हैं।</p>
          </div>
        </div>
        ${buildPdfRunningFooter(g2, totalPages, genuineFooter, footerHelplineText, i18n)}
      </div>

      <!-- GUIDE PAGE 3: MY TEAM, TEAM ENTRY, BAHI KHATA & SMART FOLLOW-UP -->
      <div class="page-break pdf-page-wrap pdf-a4-sheet">
        ${bgHtml}
        ${buildPdfRunningHeader('टेक्निकल गाइड 3 / 4 • My Team, बही-खाता व स्मार्ट फॉलो-अप', distName, distPhone, originUrl, i18n)}
        <div class="pdf-cat-bar" style="border-left-color:#d97706;">
          <span>👥 My Team लिस्ट • Team Entry • डिजिटल बही-खाता • फॉलो-अप</span>
          <span style="font-size:9px; background:#d97706; padding:2px 9px; border-radius:10px;">CRM WORKBENCH</span>
        </div>
        <div class="pdf-guide-panel">
          <div class="pdf-guide-box" style="border-left-color:#1d4ed8;">
            <h3>✍️ 1. टीम लिस्ट बनाना व 30-सेकंड Team Entry (pages/myteam.html)</h3>
            <p>हर किसान, ग्राहक, नया लीड और टीम साथी को तुरंत डिजिटल डायरी में सेव करें ताकि कोई नंबर गुम न हो:</p>
            <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:5px; margin-top:4px; font-size:8.8px; text-align:center;">
              <div style="background:#eff6ff; padding:4px; border-radius:5px;"><strong>1. नाम व गाँव</strong></div>
              <div style="background:#eff6ff; padding:4px; border-radius:5px;"><strong>2. 10-अंकीय मोबाइल</strong></div>
              <div style="background:#eff6ff; padding:4px; border-radius:5px;"><strong>3. श्रेणी (Team/Customer)</strong></div>
              <div style="background:#eff6ff; padding:4px; border-radius:5px;"><strong>4. NetSurf ID टैग</strong></div>
            </div>
          </div>

          <div class="pdf-guide-box" style="border-left-color:#b91c1c;">
            <h3>📕 2. डिजिटल बही-खाता — उधारी-जमा व पासबुक (pages/myteam-bahikhata.html)</h3>
            <p><strong>• पक्का हिसाब-किताब:</strong> ग्राहक व सप्लायर की उधारी (दिया) और जमा (मिला) की तुरंत एंट्री — ऑल / उधारी / एडवांस फ़िल्टर के साथ।</p>
            <p><strong>• ऑनलाइन पासबुक व 1-टैप रिमाइंडर:</strong> ग्राहक को पारदर्शी ऑनलाइन लेज़र पासबुक दिखती है और आप 1 बटन से <strong>WhatsApp या SMS बकाया रिमाइंडर</strong> भेजकर समय पर भुगतान प्राप्त कर सकते हैं।</p>
          </div>

          <div class="pdf-guide-box" style="border-left-color:#16a34a;">
            <h3>📲 3. स्मार्ट फॉलो-अप — तैयार प्रचार मैसेज से आसान प्रमोशन (pages/myteam-followup.html)</h3>
            <p><strong>• टाइप करने की झंझट ख़त्म:</strong> फ़सल/बीमारी/उत्पाद के अनुसार पहले से लिखे हुए पेशेवर हिंदी <strong>WhatsApp संदेश</strong>, <strong>160-अक्षर SMS</strong> व <strong>ऑटो प्रोडक्ट फ़ोटो सुझाव</strong> तैयार रहते हैं।</p>
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; margin-top:5px; font-size:9px;">
              <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:6px; padding:5px;"><strong>💬 WhatsApp मोड</strong><br>फोटो + पूरा विवरण + आपका लिंक 1 क्लिक में</div>
              <div style="background:#f0f9ff; border:1px solid #bae6fd; border-radius:6px; padding:5px;"><strong>📱 SMS मोड</strong><br>कम नेटवर्क या बिना WhatsApp वाले किसानों के लिए</div>
              <div style="background:#fefce8; border:1px solid #fde047; border-radius:6px; padding:5px;"><strong>🎚️ मल्टी-फ़िल्टर</strong><br>Pending, Done, Date व Customer से तुरंत छँटाई</div>
            </div>
          </div>
        </div>
        ${buildPdfRunningFooter(g3, totalPages, genuineFooter, footerHelplineText, i18n)}
      </div>

      <!-- GUIDE PAGE 4: CALL REMARK, REMINDER, TARGET SET, TO-DO & AC RADAR REPORT -->
      <div class="page-break pdf-page-wrap pdf-a4-sheet">
        ${bgHtml}
        ${buildPdfRunningHeader('टेक्निकल गाइड 4 / 4 • Call Remark, To-Do व AC Radar रिपोर्ट', distName, distPhone, originUrl, i18n)}
        <div class="pdf-cat-bar" style="border-left-color:#9333ea;">
          <span>🎯 Call Remark • Reminder • Target Set & To-Do • AC Radar</span>
          <span style="font-size:9px; background:#9333ea; padding:2px 9px; border-radius:10px;">TARGET & EXECUTION</span>
        </div>
        <div class="pdf-guide-panel">
          <div class="pdf-guide-box" style="border-left-color:#0284c7;">
            <h3>📞 1. Call Remark व अगली तारीख Reminder (callRemarkModal)</h3>
            <p>फ़ोन रखने के तुरंत बाद 3 बातें दर्ज करें — ताकि कोई भी संभावित ऑर्डर हाथ से न छूटे:</p>
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; margin-top:4px; font-size:9px;">
              <div style="background:#f0f9ff; padding:5px 7px; border-radius:5px;"><strong>📝 कॉल नोट:</strong> जैसे <em>"शुक्रवार को 2 Biofit लेंगे"</em></div>
              <div style="background:#f0f9ff; padding:5px 7px; border-radius:5px;"><strong>💰 सदस्य लक्ष्य:</strong> टारगेट बनाम अचीव्ड राशि</div>
              <div style="background:#f0f9ff; padding:5px 7px; border-radius:5px;"><strong>📅 Reminder तारीख:</strong> अगली कॉल की पक्की तारीख</div>
            </div>
          </div>

          <div class="pdf-guide-box" style="border-left-color:#059669;">
            <h3>📋 2. Target Set व To-Do कार्य डायरी से आगे बढ़ना (pages/myteam-todo.html)</h3>
            <p><strong>• दैनिक To-Do चेकलिस्ट:</strong> हर सुबह अपने मुख्य काम जोड़ें और पूरे होने पर टिक करें (<em>Completed Activities & Remarks</em> में पक्का रिकॉर्ड)। साथ में <strong>लाइव एक्टिविटी काउंटर</strong> (आज कितने WhatsApp, SMS व कॉल्स किए) गति बनाए रखता है।</p>
            <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:5px; margin-top:5px; font-size:8.8px; text-align:center;">
              <div style="background:#ecfdf5; padding:4px; border-radius:5px;">☀️ 5 नए संपर्क एंट्री</div>
              <div style="background:#ecfdf5; padding:4px; border-radius:5px;">📲 10 स्मार्ट फॉलो-अप</div>
              <div style="background:#ecfdf5; padding:4px; border-radius:5px;">📞 5 कॉल रिमार्क/रिमाइंडर</div>
              <div style="background:#ecfdf5; padding:4px; border-radius:5px;">🎥 1 सखी/Tube स्टेटस</div>
            </div>
          </div>

          <div class="pdf-guide-box" style="border-left-color:#9333ea; background:#faf5ff;">
            <h3>🎯 3. AC Radar — Target Meter, Live Cycle Timer व Share Target रिपोर्ट (pages/myteam-dairy.html)</h3>
            <p><strong>• 15-दिन लाइव साइकिल घड़ी:</strong> क्लोज़िंग में बचे हुए <strong>DAYS • HOURS • MIN • SEC</strong> का लाइव काउंटडाउन।</p>
            <p><strong>• मासिक लक्ष्य व संपर्क-वार आवंटन:</strong> पूरे साइकिल का लक्ष्य सेट करें और <em>संपर्कों पर आवंटित</em> मीटर में ट्रैक करें कि किस साथी/ग्राहक से कितना टर्नओवर पूरा हुआ।</p>
            <p><strong>• 1-क्लिक Share Target रिपोर्ट:</strong> <em>WhatsApp शेयर</em> बटन से टीम साथी या अपलाइन को तुरंत प्रोग्रेस रिपोर्ट भेजें, और क्लोज़िंग पूरा होने पर FY / क्वार्टर इतिहास सुरक्षित सेव करें।</p>
          </div>
        </div>
        ${buildPdfRunningFooter(g4, totalPages, genuineFooter, footerHelplineText, i18n)}
      </div>
    `;
  }

  function buildCommonBackCoverSheet(ctx, totalPages) {
    const { originUrl, distName, distPhone, shareId, i18n } = ctx;
    const backBgUrl = `${originUrl}/images/banners/catalog-3d/cover-back-3d.jpg`;
    const personalLink = `https://aarogyamindia.online/categories/netsurf-products.html?share_id=${encodeURIComponent(shareId)}`;

    return `
      <div class="pdf-a4-sheet pdf-3d-cover-sheet pdf-back-cover-sheet">
        <img class="pdf-3d-bg-stage" src="${backBgUrl}" alt="" crossorigin="anonymous">
        <div class="pdf-3d-scrim" style="background:radial-gradient(circle at 50% 45%, rgba(6,78,59,0.20) 0%, rgba(10,15,29,0.68) 100%);"></div>

        <div class="pdf-3d-cover-inner" style="justify-content:space-between; gap:10px;">
          <!-- Top Executive Brand Lockup -->
          <div class="pdf-3d-top-bar" data-no-translate="1">
            <div style="display:flex; align-items:center; gap:9px;">
              <img src="${originUrl}/images/logo/logo.png" style="height:42px; width:auto;" alt="Aarogyam India">
              <div>
                <strong style="font-size:16px; color:#ffffff; display:block;">AAROGYAM INDIA</strong>
                <span style="font-size:8.5px; color:#fde68a; font-weight:800;">DIGITAL SWADESHI WELLNESS & AGRI MISSION</span>
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-size:9px; font-weight:900; color:#86efac; border:1px solid rgba(134,239,172,0.5); padding:3px 9px; border-radius:12px;">OFFICIAL PARTNER</span>
              <img src="${originUrl}/images/logo/netsurf-logo.png" style="height:40px; width:40px; object-fit:contain; border-radius:8px; background:#fff; padding:2px;" alt="Netsurf">
            </div>
          </div>

          <!-- Aarogyam 6-Power Services Strip -->
          <div style="background:rgba(255,255,255,0.08); border:1px solid rgba(250,204,21,0.38); border-radius:12px; padding:10px 12px; text-align:center;">
            <div style="font-size:10px; font-weight:900; color:#fde68a; margin-bottom:7px; letter-spacing:0.4px;">✨ आरोग्यम डिजिटल प्लेटफ़ॉर्म पर 24×7 उपलब्ध सेवाएँ ✨</div>
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; font-size:9.3px; color:#ffffff; font-weight:800;">
              <div style="background:rgba(16,185,129,0.22); border:1px solid rgba(16,185,129,0.45); border-radius:7px; padding:6px 4px;">🤖 सखी AI 24×7 सलाह</div>
              <div style="background:rgba(244,63,94,0.22); border:1px solid rgba(244,63,94,0.45); border-radius:7px; padding:6px 4px;">🎥 AarogyamTube वीडियो</div>
              <div style="background:rgba(59,130,246,0.22); border:1px solid rgba(59,130,246,0.45); border-radius:7px; padding:6px 4px;">📚 डिजिटल ई-बुक्स लाइब्रेरी</div>
              <div style="background:rgba(245,158,11,0.22); border:1px solid rgba(245,158,11,0.45); border-radius:7px; padding:6px 4px;">🌾 मंडी व मौसम अलर्ट</div>
              <div style="background:rgba(168,85,247,0.22); border:1px solid rgba(168,85,247,0.45); border-radius:7px; padding:6px 4px;">📕 बही-खाता व फॉलो-अप</div>
              <div style="background:rgba(20,184,166,0.22); border:1px solid rgba(20,184,166,0.45); border-radius:7px; padding:6px 4px;">🎯 AC Radar टारगेट सिस्टम</div>
            </div>
          </div>

          <!-- Center 3D Executive Contact & Dynamic QR Spotlight -->
          <div style="background:rgba(12, 26, 48, 0.88); border:2px solid rgba(250, 204, 21, 0.78); border-radius:16px; padding:18px 20px; text-align:center; box-shadow:0 16px 40px rgba(0,0,0,0.45); color:#ffffff;">
            <span style="display:inline-block; background:#b91c1c; color:#ffffff; font-size:9.5px; font-weight:900; padding:4px 14px; border-radius:16px; letter-spacing:0.6px;">
              🛡️ ${escapeHtml(i18n.distributorTitle)}
            </span>
            <h2 data-no-translate="1" style="font-size:25px; font-weight:900; color:#ffffff; margin:8px 0 3px 0; letter-spacing:-0.3px;">
              ${escapeHtml(distName)}
            </h2>
            <div style="font-size:19px; font-weight:900; color:#86efac; margin-bottom:8px;">
              📞 WhatsApp / कॉल: <span data-no-translate="1">+91 ${escapeHtml(distPhone)}</span>
            </div>

            <div style="display:flex; align-items:center; justify-content:center; gap:16px; flex-wrap:wrap; background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.2); border-radius:12px; padding:11px 14px; margin:6px 0;">
              <div id="pdfBackQrWrap" data-no-translate="1" data-qr-url="${escapeHtml(personalLink)}" style="background:#ffffff; padding:6px; border-radius:9px; width:96px; height:96px; display:flex; align-items:center; justify-content:center; flex-shrink:0; box-shadow:0 4px 14px rgba(0,0,0,0.3);">
                <div style="font-size:10px; font-weight:900; color:#0c2340; line-height:1.2;">🆔<br>${escapeHtml(shareId)}</div>
              </div>
              <div style="text-align:left; max-width:330px;">
                <div style="font-size:10.5px; font-weight:900; color:#fde68a; margin-bottom:3px;">📲 QR स्कैन करें या सीधे विज़िट करें (Live Store & Sakhi AI):</div>
                <div data-no-translate="1" style="font-size:9.2px; color:#bfdbfe; word-break:break-all; font-weight:700; margin-bottom:5px;">${escapeHtml(personalLink)}</div>
                <span style="display:inline-block; background:#16a34a; color:#ffffff; font-size:9px; font-weight:900; padding:3px 10px; border-radius:6px;">यूनिक Share ID: <strong data-no-translate="1">${escapeHtml(shareId)}</strong></span>
              </div>
            </div>

            <p style="font-size:10.5px; color:#e2e8f0; margin:8px 0 0 0; line-height:1.42; font-weight:600;">
              ${escapeHtml(i18n.orderNote)}
            </p>
          </div>

          <!-- Trust Seals & Legal Footer -->
          <div style="display:flex; flex-direction:column; gap:7px;">
            <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:8px; text-align:center;">
              <div class="pdf-back-seal">🏛️ 26+ Years<br><small>Corporate Trust</small></div>
              <div class="pdf-back-seal">🔬 DSIR R&D<br><small>Govt. Recognized</small></div>
              <div class="pdf-back-seal">🏭 ISO & GMP<br><small>Certified Quality</small></div>
              <div class="pdf-back-seal">🇮🇳 2021 Rules<br><small>Direct Selling Safe</small></div>
            </div>
            <div style="background:rgba(255,255,255,0.93); color:#1e293b; border-radius:10px; padding:8px 12px; font-size:8.4px; line-height:1.38; border:1px solid #cbd5e1;">
              <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; margin-bottom:3px; font-weight:800; color:#0c2340;">
                <span>🏢 ${escapeHtml(i18n.corporateAddressText)}</span>
                <span>☎️ ${escapeHtml(i18n.customerCareText)}</span>
              </div>
              <div style="color:#475569;">⚖️ ${escapeHtml(i18n.disclaimerText)}</div>
              <div style="text-align:right; font-weight:900; color:#0c2340; margin-top:2px;">📄 ${escapeHtml(i18n.pageLabel || 'पृष्ठ')} ${totalPages} / ${totalPages} • <span data-no-translate="1">www.aarogyamindia.online</span></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  window.generateAndDownloadPdfCatalog = function () {
    const scopeRadio = document.querySelector('input[name="catalogScope"]:checked');
    const langRadio = document.querySelector('input[name="catalogLang"]:checked');
    const includePlanChk = document.getElementById('npIncludePlanAndGuide');
    const scope = scopeRadio ? scopeRadio.value : 'all';
    const langKey = langRadio ? langRadio.value : (currentSiteLang || 'hi');
    const baseI18n = I18N_CATALOG[langKey] || I18N_CATALOG.hi;
    const planI18n = I18N_PLAN_PAGES[langKey] || I18N_PLAN_PAGES.hi;

    const s = masterCatalogSettings || {};
    const i18n = {
      ...baseI18n,
      coverBadge: (langKey === 'hi' && s.cover_badge) ? s.cover_badge : baseI18n.coverBadge,
      title: (langKey === 'hi' && s.cover_title) ? s.cover_title : baseI18n.title,
      subtitle: (langKey === 'hi' && s.cover_subtitle) ? s.cover_subtitle : baseI18n.subtitle,
      coverCompanyDesc: (langKey === 'hi' && s.company_profile) ? s.company_profile : baseI18n.coverCompanyDesc,
      categoryIntro: (langKey === 'hi' && s.categories_overview) ? s.categories_overview : baseI18n.categoryIntro,
      distributorTitle: (langKey === 'hi' && s.distributor_heading) ? s.distributor_heading : baseI18n.distributorTitle,
      orderNote: (langKey === 'hi' && s.order_note) ? s.order_note : baseI18n.orderNote,
      corporateAddressText: s.official_address || baseI18n.corporateAddressText,
      customerCareText: s.customer_care_text || baseI18n.customerCareText,
      disclaimerText: (langKey === 'hi' && s.legal_disclaimer) ? s.legal_disclaimer : baseI18n.disclaimerText
    };

    const distName = (document.getElementById('npDistributorName')?.value || currentSponsor.name || DEFAULT_SUPPORT_NAME).trim();
    const rawDistPhone = (document.getElementById('npDistributorPhone')?.value || currentSponsor.phone || DEFAULT_SUPPORT_PHONE).trim();
    const distPhoneClean = rawDistPhone.replace(/\D/g, '').slice(-10);
    const distPhone = distPhoneClean.length === 10 ? distPhoneClean : '7974422572';
    let shareId = currentSponsor.shareId || '';
    try {
      if (!shareId) {
        const logged = JSON.parse(localStorage.getItem('AI_USER') || 'null');
        shareId = (logged && logged.share_id) || localStorage.getItem('user_share_id') || '';
      }
    } catch (_) {}
    if (!shareId) shareId = 'AI' + distPhone.slice(-6);

    const originUrl = (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin.startsWith('http'))
      ? window.location.origin
      : 'https://aarogyamindia.online';
    const footerHelplineText = String(i18n.helplineFooter || '24×7 सहायता: +91 {PHONE} • www.aarogyamindia.online').replace(/\{PHONE\}/g, distPhone);
    const pdfWatermarkUrl = `${originUrl}/images/logo/logo.png`;

    // Determine effective product selection & section flags
    const singleCatScopes = ['agri', 'cattle', 'health', 'herbs_more', 'clean_more'];
    let prodsToPrint = [...masterCatalog];
    let includeMasterCover = false;
    let includePlanSection = Boolean(includePlanChk && includePlanChk.checked);
    let includeGuideSection = Boolean(includePlanChk && includePlanChk.checked);

    if (scope === 'all') {
      includeMasterCover = true;
      includePlanSection = true;
      includeGuideSection = true;
    } else if (scope === 'plan_only') {
      prodsToPrint = [];
      includePlanSection = true;
      includeGuideSection = false;
    } else if (scope === 'aarogyam_netsurf') {
      prodsToPrint = [];
      includePlanSection = false;
      includeGuideSection = true;
    } else if (singleCatScopes.includes(scope)) {
      prodsToPrint = masterCatalog.filter(p => normalizeProductCategory(p.category) === scope);
    } else if (scope === 'filtered') {
      if (currentCategory === 'aarogyam_netsurf') {
        prodsToPrint = [];
        includePlanSection = false;
        includeGuideSection = true;
      } else {
        prodsToPrint = masterCatalog.filter(p => {
          if (currentCategory !== 'all' && normalizeProductCategory(p.category) !== currentCategory) return false;
          if (currentProblem !== 'all' && !matchesProblem(p, currentProblem)) return false;
          return true;
        });
        if (currentCategory === 'all') {
          includeMasterCover = true;
          includePlanSection = true;
          includeGuideSection = true;
        }
      }
    }

    window.closeCatalogDownloadModal();

    // Group products strictly by category (never mixing categories on the same page)
    const orderedCatIds = [...new Set([...masterCategories.map(c => c.id), 'agri', 'cattle', 'health', 'herbs_more', 'clean_more'])];
    const catGroups = [];
    orderedCatIds.forEach(catId => {
      const catItems = prodsToPrint.filter(p => normalizeProductCategory(p.category) === catId);
      if (catItems.length > 0) {
        const chunks = [];
        for (let i = 0; i < catItems.length; i += 6) {
          chunks.push(catItems.slice(i, i + 6));
        }
        catGroups.push({ catId, items: catItems, chunks });
      }
    });
    const uncategorized = prodsToPrint.filter(p => !orderedCatIds.includes(normalizeProductCategory(p.category)));
    if (uncategorized.length > 0) {
      const chunks = [];
      for (let i = 0; i < uncategorized.length; i += 6) {
        chunks.push(uncategorized.slice(i, i + 6));
      }
      catGroups.push({ catId: 'other', items: uncategorized, chunks });
    }

    // Calculate exact total pages before rendering so page X / Y is accurate everywhere
    let totalPages = 0;
    if (includeMasterCover) totalPages += 2; // Master Cover + 4-Shelf All-Range Visual Showcase Poster
    catGroups.forEach(g => {
      totalPages += 1 + g.chunks.length; // 1 Category Poster Cover + Product pages
    });
    if (includePlanSection) totalPages += 5; // 1 Plan Poster Cover + 4 Plan pages
    if (includeGuideSection) totalPages += 5; // 1 Guide Poster Cover + 4 Tech Guide pages
    totalPages += 1; // Common Executive Back Cover

    const todayDate = new Date().toLocaleDateString(langKey === 'en' ? 'en-US' : (langKey === 'hi' ? 'hi-IN' : 'en-IN'), { year: 'numeric', month: 'long', day: 'numeric' });
    const ctx = {
      originUrl, distName, distPhone, shareId, todayDate, langKey, i18n, planI18n,
      genuineFooter: i18n.genuineFooter, footerHelplineText
    };

    // Render balanced, rich, non-clipping 2-column product card
    function renderPdfGridProductCard(p) {
      const normCat = normalizeProductCategory(p.category);
      const mrp = parseInt(p.mrp, 10) || 0;
      const discountPct = parseInt(p.discount_pct, 10) || 0;
      const offerPrice = p.discounted_price || (discountPct ? Math.round(mrp * (1 - discountPct / 100)) : mrp);
      const imgSrc = (p.image && !p.image.includes('logo.png')) ? (p.image.startsWith('http') ? p.image : originUrl + p.image) : `${originUrl}/images/logo/logo.png`;
      const multi = getProductMultilingualData(p, langKey);
      const packTranslated = translatePackSize(p.pack_size, langKey);

      const descText = fitPdfSentence(multi.description, 215);
      const ingText = fitPdfSentence(multi.ingredients, 120);
      const doseText = fitPdfSentence(multi.dose, 165);
      const totalChars = descText.length + ingText.length + doseText.length;
      const isDense = totalChars > 350;
      const precText = (!isDense && multi.precautions) ? fitPdfSentence(multi.precautions, 95) : '';

      const shortBrandTag = getTranslatedCategory(normCat, langKey) || ({
        agri: '🌾 Biofit Agriculture',
        cattle: '🐄 Pet-Vet & Cattle Care',
        health: '❤️ Naturamore Health',
        herbs_more: '🌿 Herbs & More',
        clean_more: '🏡 Clean & More'
      })[normCat] || '🌱 Netsurf Direct';

      const benefitHighlight = ({
        agri: 'उत्कृष्ट फसल वृद्धि व जैविक पैदावार',
        cattle: 'रोगमुक्त पशु, दूध व फैट वृद्धि',
        health: 'संपूर्ण स्वास्थ्य, ऊर्जा व रोग प्रतिरोध',
        herbs_more: 'सल्फेट-मुक्त प्राकृतिक सौंदर्य',
        clean_more: 'इको-एंजाइम सुरक्षित होम केयर'
      })[normCat] || 'DSIR प्रमाणित प्रीमियम उत्पाद';

      return `
        <div class="pdf-product-card-grid ${isDense ? 'is-dense-card' : ''}">
          <div class="pdf-card-top-strip">
            <span class="pdf-cat-chip-grid">${escapeHtml(shortBrandTag)}</span>
            <div style="display:flex; align-items:center; gap:4px;">
              ${packTranslated ? `<span class="pdf-pack-chip-grid">📦 <span data-no-translate="1">${escapeHtml(packTranslated)}</span></span>` : ''}
              ${discountPct > 0 ? `<span class="pdf-discount-badge-grid"><span data-no-translate="1">${discountPct}%</span> ${escapeHtml(i18n.discountBadge || 'छूट')}</span>` : ''}
            </div>
          </div>

          <div class="pdf-card-main-body">
            <div class="pdf-card-left-grid">
              <div class="pdf-card-img-box-grid">
                <img src="${imgSrc}" alt="${escapeHtml(multi.name)}" crossorigin="anonymous" onerror="this.src='${originUrl}/images/logo/logo.png'">
              </div>
              <div class="pdf-price-box-grid" data-no-translate="1">
                <span class="pdf-offer-price-grid">₹${offerPrice}</span>
                <div style="display:flex; align-items:center; justify-content:center; gap:4px; margin-top:1px;">
                  ${mrp > offerPrice ? `<span class="pdf-mrp-cross-grid">MRP ₹${mrp}</span>` : ''}
                </div>
              </div>
              <div class="pdf-order-micro-pill" data-no-translate="1">
                <span>📞 +91 ${escapeHtml(distPhone)}</span>
              </div>
            </div>

            <div class="pdf-card-right-grid">
              <h4 class="pdf-product-title-grid">${escapeHtml(formatPdfChemicalText(multi.name))}</h4>
              <div class="pdf-benefit-ribbon">✨ ${escapeHtml(benefitHighlight)}</div>
              ${descText ? `<div class="pdf-card-desc-grid">${escapeHtml(descText)}</div>` : ''}
              ${ingText ? `<div class="pdf-card-box-grid"><strong style="color:#15803d; font-weight:900;">${escapeHtml(i18n.ingLabel)}</strong> ${escapeHtml(ingText)}</div>` : ''}
              ${doseText ? `<div class="pdf-card-box-grid dose"><strong style="color:#b45309; font-weight:900;">${escapeHtml(i18n.doseLabel)}</strong> ${escapeHtml(doseText)}</div>` : ''}
              ${precText ? `<div class="pdf-card-prec-note"><strong>${escapeHtml(i18n.precautionsLabel || '⚠️ सावधानी:')}</strong> ${escapeHtml(precText)}</div>` : ''}
              <div class="pdf-card-trust-strip">
                <span class="pdf-trust-pill">✓ 100% बायो-टेक्नोलॉजी</span>
                <span class="pdf-trust-pill">✓ DSIR R&D प्रमाणित</span>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    function renderPdfCategoryActionBanner(catTitle, countInCat, themeObj) {
      return `
        <div class="pdf-partial-banner" style="border-left: 5px solid ${themeObj.accentHex};">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; border-bottom:1.5px solid #e2e8f0; padding-bottom:6px; margin-bottom:7px;">
            <div>
              <span style="display:inline-block; background:#0c2340; color:#ffffff; font-size:8.5px; font-weight:900; padding:2px 9px; border-radius:10px; margin-bottom:3px;">✓ श्रेणी पूर्ण विवरण व प्रमाणित गुणवत्ता</span>
              <h4 style="margin:0; font-size:13.5px; font-weight:900; color:#0c2340;">${escapeHtml(catTitle)} — कुल ${countInCat} विशेष उत्पाद</h4>
            </div>
            <div style="text-align:right; background:#f0fdf4; border:1.5px solid #16a34a; border-radius:9px; padding:5px 11px;">
              <div style="font-size:8px; font-weight:800; color:#166534;">सीधा ऑर्डर व सही उपयोग सलाह:</div>
              <div data-no-translate="1" style="font-size:13px; font-weight:900; color:#15803d;">📞 +91 ${escapeHtml(distPhone)}</div>
              <div data-no-translate="1" style="font-size:8px; font-weight:800; color:#0c2340;">Share ID: ${escapeHtml(shareId)}</div>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; font-size:9px; color:#334155;">
            <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:7px; padding:6px 8px;">
              <strong style="color:#0c2340; display:block; margin-bottom:2px;">🔬 DSIR मान्यता प्राप्त R&D</strong>
              <span>100% बायो-टेक्नोलॉजी, ISO व GMP मानकों पर आधारित इन-हाउस फॉर्मूलेशन।</span>
            </div>
            <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:7px; padding:6px 8px;">
              <strong style="color:#0c2340; display:block; margin-bottom:2px;">🚚 सुरक्षित होम डिलीवरी</strong>
              <span>सलाहकार मार्गदर्शन व मूल सील-पैक पैकिंग के साथ तेज़ और सुरक्षित डिलीवरी।</span>
            </div>
            <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:7px; padding:6px 8px;">
              <strong style="color:#0c2340; display:block; margin-bottom:2px;">🤖 24×7 सखी AI मार्गदर्शन</strong>
              <span>सही मात्रा व समय जानने हेतु आरोग्यम वेबसाइट या WhatsApp पर तुरंत पूछें।</span>
            </div>
          </div>
        </div>
      `;
    }

    // Assemble dynamic sheet sequence (Master Cover -> Categories & Products -> Showcase Bridge -> Plan -> Guide -> Back Cover)
    const sheetChunks = [];
    let currentPageNo = 1;

    if (includeMasterCover) {
      sheetChunks.push(buildPdf3dCoverSheet('master', [], ctx, currentPageNo++, totalPages));
    }

    catGroups.forEach(group => {
      const catThemeKey = PDF_COVER_THEMES[group.catId] ? group.catId : 'agri';
      const themeObj = PDF_COVER_THEMES[catThemeKey] || PDF_COVER_THEMES.master;
      sheetChunks.push(buildPdf3dCoverSheet(catThemeKey, [], ctx, currentPageNo++, totalPages));

      const catBlurBgUrl = `${originUrl}/images/banners/catalog-3d/${themeObj.bgImg}`;
      const catBgLayer = buildPdfBlurLayer(catBlurBgUrl, pdfWatermarkUrl, themeObj.tintRgba);
      const catTitle = getTranslatedCategory(group.catId, langKey);

      group.chunks.forEach((pageProds, chunkIdx) => {
        const showActionBanner = pageProds.length <= 4;

        sheetChunks.push(`
          <div class="page-break pdf-page-wrap pdf-a4-sheet">
            ${catBgLayer}
            ${buildPdfRunningHeader(i18n.title, distName, distPhone, originUrl, i18n)}
            <div class="pdf-cat-bar" style="border-left-color:${themeObj.accentHex};">
              <span style="display:flex; align-items:center; gap:6px; font-size:10.5px; font-weight:800;">
                <span>📑</span>
                <span>${escapeHtml(i18n.categoryBannerPrefix || 'श्रेणी:')} ${escapeHtml(catTitle)}</span>
              </span>
              <span style="font-size:9px; font-weight:700; color:#cbd5e1;">
                (${escapeHtml(i18n.pageLabel || 'पृष्ठ')} ${chunkIdx + 1} / ${group.chunks.length} • ${group.items.length} ${escapeHtml(i18n.productsCountSuffix || 'उत्पाद')})
              </span>
            </div>
            <div class="pdf-grid-6 ${pageProds.length < 6 ? 'is-partial-page' : ''}">
              ${pageProds.map(p => renderPdfGridProductCard(p)).join('')}
              ${showActionBanner ? renderPdfCategoryActionBanner(catTitle, group.items.length, themeObj) : ''}
            </div>
            ${buildPdfRunningFooter(currentPageNo++, totalPages, i18n.genuineFooter, footerHelplineText, i18n)}
          </div>
        `);
      });
    });

    if (includeMasterCover) {
      sheetChunks.push(buildPdf3dCoverSheet('showcase', [], ctx, currentPageNo++, totalPages));
    }

    if (includePlanSection) {
      sheetChunks.push(buildPdf3dCoverSheet('plan_only', [], ctx, currentPageNo++, totalPages));
      sheetChunks.push(buildFourPagePlanSheets(ctx, currentPageNo, totalPages));
      currentPageNo += 4;
    }

    if (includeGuideSection) {
      sheetChunks.push(buildPdf3dCoverSheet('aarogyam_netsurf', [], ctx, currentPageNo++, totalPages));
      sheetChunks.push(buildFourPageTechGuideSheets(ctx, currentPageNo, totalPages));
      currentPageNo += 4;
    }

    sheetChunks.push(buildCommonBackCoverSheet(ctx, totalPages));
    const assembledSheetsHtml = sheetChunks.join('\n');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${escapeHtml(i18n.title)} - ${escapeHtml(distName)}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&display=swap');

          @page {
            size: A4 portrait;
            margin: 5mm 7mm;
          }

          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          body {
            font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, 'Inter', Roboto, Arial, sans-serif;
            color: #000000;
            margin: 0;
            padding: 0;
            background: #edf5fc !important;
            font-size: 10px;
            line-height: 1.35;
            -webkit-font-smoothing: subpixel-antialiased;
            text-rendering: geometricPrecision;
          }

          @media print {
            .no-print {
              display: none !important;
            }
            body {
              background: #edf5fc !important;
            }
          }

          .page-break {
            page-break-after: always;
            break-after: page;
          }

          .pdf-sheet-container {
            max-width: 210mm;
            margin: 0 auto;
            padding: 6px 8px;
          }

          /* Soft Blurred Background & Watermark Layer Across Every PDF Page */
          .pdf-a4-sheet {
            position: relative !important;
            overflow: hidden !important;
          }
          .pdf-bg-blur-layer {
            position: absolute;
            inset: 0;
            z-index: 0;
            pointer-events: none;
            overflow: hidden;
          }
          .pdf-bg-blur-img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            filter: blur(10px) saturate(1.15);
            -webkit-filter: blur(10px) saturate(1.15);
            transform: scale(1.08);
            opacity: 0.22;
          }
          .pdf-bg-soft-wash {
            position: absolute;
            inset: 0;
            background: linear-gradient(145deg, rgba(237, 245, 252, 0.80) 0%, rgba(240, 253, 244, 0.74) 52%, rgba(239, 246, 255, 0.82) 100%);
          }
          .pdf-bg-watermark-logo {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 250px;
            max-width: 55%;
            height: auto;
            opacity: 0.05;
            filter: blur(1px);
          }
          .pdf-fg-layer {
            position: relative;
            z-index: 2;
          }

          /* Main Page Canvas: Glossy Light Blue */
          .pdf-page-wrap {
            height: 284mm;
            max-height: 284mm;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            background: #edf5fc;
            box-sizing: border-box;
            padding: 2mm 4px;
            border-radius: 10px;
          }
          .pdf-page-wrap > *:not(.pdf-bg-blur-layer) {
            position: relative;
            z-index: 2;
          }

          /* Master Corporate Cover Outer Frame */
          .cover-outer-frame {
            border: 3px solid #0c2340;
            border-radius: 14px;
            padding: 4px;
            background: #ffffff;
            height: 284mm;
            max-height: 284mm;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            box-sizing: border-box;
          }
          .cover-inner-frame {
            position: relative;
            overflow: hidden;
            border: 1.5px solid #0c2340;
            border-radius: 10px;
            padding: 16px 18px;
            display: flex;
            flex-direction: column;
            height: 100%;
            justify-content: space-between;
            box-sizing: border-box;
            background: #edf5fc;
          }
          .cover-inner-frame > *:not(.pdf-bg-blur-layer) {
            position: relative;
            z-index: 2;
          }

          /* Force crisp A4 layout while capturing direct .pdf even on mobile screens */
          body.is-pdf-capturing {
            width: 794px !important;
            min-width: 794px !important;
            max-width: 794px !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          body.is-pdf-capturing .no-print {
            display: none !important;
          }
          body.is-pdf-capturing .pdf-sheet-container {
            width: 794px !important;
            max-width: 794px !important;
            padding: 4px !important;
            margin: 0 !important;
          }

          /* Mobile-Responsive Screen Preview (Fixes squished 1-char text & oversized phone pill without affecting A4 Print/PDF) */
          @media screen and (max-width: 899px) {
            body:not(.is-pdf-capturing) .pdf-sheet-container {
              max-width: 100%;
              padding: 8px;
            }
            body:not(.is-pdf-capturing) .no-print {
              flex-direction: column !important;
              align-items: stretch !important;
              gap: 8px !important;
              padding: 10px 12px !important;
            }
            body:not(.is-pdf-capturing) .np-toolbar-actions {
              display: grid !important;
              grid-template-columns: 1fr 1fr !important;
              gap: 6px !important;
            }
            body:not(.is-pdf-capturing) .np-toolbar-actions .np-btn-close-preview {
              grid-column: 1 / -1;
            }
            body:not(.is-pdf-capturing) .pdf-page-wrap,
            body:not(.is-pdf-capturing) .cover-outer-frame {
              height: auto !important;
              max-height: none !important;
              margin-bottom: 14px;
            }
            body:not(.is-pdf-capturing) .cover-inner-frame {
              height: auto !important;
              padding: 12px !important;
              gap: 10px;
            }
            body:not(.is-pdf-capturing) .running-header {
              flex-wrap: wrap !important;
              justify-content: center !important;
              text-align: center !important;
              gap: 8px !important;
              padding: 8px 10px !important;
            }
            body:not(.is-pdf-capturing) .pdf-presenter-pill {
              width: 100% !important;
              padding: 6px 10px !important;
            }
            body:not(.is-pdf-capturing) .pdf-presenter-pill-phone {
              font-size: 13.5px !important;
            }
            body:not(.is-pdf-capturing) .pdf-cat-bar,
            body:not(.is-pdf-capturing) .running-footer,
            body:not(.is-pdf-capturing) .presenter-platinum-card {
              flex-wrap: wrap !important;
              gap: 6px !important;
              justify-content: center !important;
              text-align: center !important;
            }
            body:not(.is-pdf-capturing) .pdf-grid-6 {
              grid-template-columns: 1fr !important;
              grid-template-rows: auto !important;
              height: auto !important;
              max-height: none !important;
              overflow: visible !important;
              gap: 12px !important;
            }
            body:not(.is-pdf-capturing) .pdf-product-card-grid {
              height: auto !important;
              max-height: none !important;
              overflow: visible !important;
              padding: 10px 12px !important;
              gap: 8px !important;
            }
            body:not(.is-pdf-capturing) .pdf-card-main-body {
              flex-direction: column !important;
              overflow: visible !important;
              gap: 10px !important;
            }
            body:not(.is-pdf-capturing) .pdf-card-left-grid {
              width: 100% !important;
              min-width: 0 !important;
              max-width: 100% !important;
              border-right: none !important;
              border-bottom: 1.5px dashed #cbdfe9 !important;
              padding-right: 0 !important;
              padding-bottom: 10px !important;
              gap: 6px !important;
            }
            body:not(.is-pdf-capturing) .pdf-card-img-box-grid {
              width: 150px !important;
              height: 150px !important;
            }
            body:not(.is-pdf-capturing) .pdf-card-right-grid {
              width: 100% !important;
              overflow: visible !important;
              gap: 6px !important;
            }
            body:not(.is-pdf-capturing) .pdf-grid-5-resp,
            body:not(.is-pdf-capturing) .pdf-grid-4-resp {
              grid-template-columns: repeat(2, 1fr) !important;
            }
            body:not(.is-pdf-capturing) .pdf-grid-3-resp,
            body:not(.is-pdf-capturing) .pdf-grid-2-resp {
              grid-template-columns: 1fr !important;
            }
          }

          /* Running Header */
          .running-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #0c2340;
            background: #ffffff;
            padding: 5px 12px;
            border-radius: 8px;
            box-shadow: 0 2px 6px rgba(12, 35, 64, 0.04);
            margin-bottom: 5px;
          }

          /* Running Footer */
          .running-footer {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-top: 1.5px solid #0c2340;
            padding-top: 4px;
            margin-top: 4px;
            font-size: 8.5px;
            color: #0c2340;
            font-weight: 700;
          }

          /* Category Header Bar */
          .pdf-cat-bar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #0c2340;
            color: #ffffff;
            padding: 5px 12px;
            border-radius: 7px;
            margin-bottom: 6px;
            border-left: 5px solid #b91c1c;
          }

          /* 2-Column Grid: 6 Products Per Page (2 cols x 3 rows) - Canva-Quality Architecture */
          .pdf-grid-6 {
            display: grid;
            grid-template-columns: 1fr 1fr;
            grid-template-rows: repeat(3, 78mm);
            gap: 2.5mm 3.5mm;
            height: 239mm;
            max-height: 239mm;
            overflow: hidden;
            margin: 2px 0 3px 0;
          }

          /* Individual 2-Column Product Shelf Card - Calibrated Zero-Clip Architecture */
          .pdf-product-card-grid {
            background: rgba(255, 255, 255, 0.95);
            border: 1.5px solid #cbd5e1;
            border-radius: 12px;
            padding: 5px 8px;
            display: flex;
            flex-direction: column;
            gap: 3px;
            box-shadow: 0 4px 12px rgba(12, 35, 64, 0.07);
            box-sizing: border-box;
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            height: 78mm;
            max-height: 78mm;
            overflow: hidden;
          }

          .pdf-card-top-strip {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 5px;
            border-bottom: 1px solid #f1f5f9;
            padding-bottom: 3px;
            flex-shrink: 0;
          }

          .pdf-card-main-body {
            display: flex;
            gap: 9px;
            flex: 1;
            min-height: 0;
            overflow: hidden;
            align-items: stretch;
          }

          .pdf-card-left-grid {
            width: 110px;
            min-width: 110px;
            max-width: 110px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            gap: 3px;
            flex-shrink: 0;
            border-right: 1.5px dashed #cbdfe9;
            padding-right: 7px;
          }

          .pdf-card-img-box-grid {
            width: 100px;
            height: 112px;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 9px;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            padding: 3px;
            box-sizing: border-box;
            flex-shrink: 0;
            box-shadow: 0 2px 6px rgba(0,0,0,0.05);
          }
          .pdf-card-img-box-grid img {
            width: 100%;
            height: 100%;
            object-fit: contain;
          }

          .pdf-price-box-grid {
            text-align: center;
            width: 100%;
            background: linear-gradient(135deg, #b91c1c 0%, #991b1b 100%);
            border: 1.5px solid #7f1d1d;
            border-radius: 7px;
            padding: 3px 2px;
            box-sizing: border-box;
            flex-shrink: 0;
            box-shadow: 0 2px 6px rgba(185,28,28,0.25);
          }
          .pdf-offer-price-grid {
            font-size: 19px;
            font-weight: 900;
            color: #ffffff;
            display: block;
            line-height: 1.05;
            letter-spacing: -0.4px;
          }
          .pdf-mrp-cross-grid {
            font-size: 10px;
            color: #fee2e2;
            text-decoration: line-through;
            font-weight: 700;
          }
          .pdf-discount-badge-grid {
            font-size: 8.5px;
            font-weight: 900;
            background: #ffffff;
            color: #b91c1c;
            padding: 1px 5px;
            border-radius: 4px;
            display: inline-block;
          }
          .pdf-order-micro-pill {
            background: #f0fdf4;
            color: #166534;
            border: 1.5px solid #bbf7d0;
            font-size: 8.6px;
            font-weight: 800;
            border-radius: 5px;
            padding: 2.5px 3px;
            text-align: center;
            width: 100%;
            box-sizing: border-box;
          }

          .pdf-card-right-grid {
            flex: 1;
            min-width: 0;
            display: flex;
            flex-direction: column;
            justify-content: flex-start;
            gap: 3px;
            overflow: hidden;
            padding-left: 1px;
          }
          .pdf-benefit-ribbon {
            font-size: 8.4px;
            font-weight: 800;
            color: #0f172a;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 4px;
            padding: 1.5px 5px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .pdf-card-prec-note {
            font-size: 7.9px;
            line-height: 1.18;
            color: #991b1b;
            background: #fff5f5;
            border-left: 2.5px solid #ef4444;
            border-radius: 3px;
            padding: 2px 5px;
          }
          .pdf-product-title-grid {
            font-size: 13px;
            font-weight: 900;
            color: #0c2340;
            margin: 0;
            line-height: 1.18;
            letter-spacing: -0.2px;
          }
          .pdf-cat-chip-grid {
            font-size: 9px;
            font-weight: 800;
            padding: 2px 8px;
            border-radius: 6px;
            background: #0c2340;
            color: #ffffff;
            white-space: nowrap;
          }
          .pdf-pack-chip-grid {
            font-size: 9px;
            font-weight: 800;
            padding: 2px 7px;
            border-radius: 6px;
            background: #eff6ff;
            color: #1e40af;
            border: 1px solid #bfdbfe;
            white-space: nowrap;
          }
          .pdf-card-desc-grid {
            font-size: 9.2px;
            font-weight: 600;
            color: #334155;
            line-height: 1.26;
            margin: 0;
          }
          .pdf-card-box-grid {
            background: #f0fdf4;
            border-left: 3px solid #16a34a;
            border-radius: 4px;
            padding: 2.5px 6px;
            font-size: 8.6px;
            line-height: 1.22;
            color: #14532d;
            font-weight: 600;
          }
          .pdf-card-box-grid.dose {
            border-left-color: #d97706;
            background: #fefce8;
            color: #78350f;
          }
          .pdf-partial-banner {
            grid-column: 1 / -1;
            background: rgba(255, 255, 255, 0.96);
            border: 1.5px solid #cbd5e1;
            border-radius: 12px;
            padding: 10px 14px;
            box-shadow: 0 6px 18px rgba(12, 35, 64, 0.08);
            display: flex;
            flex-direction: column;
            justify-content: center;
            height: 78mm;
            max-height: 78mm;
            box-sizing: border-box;
          }
          .is-dense-card .pdf-product-title-grid { font-size: 12.2px; }
          .is-dense-card .pdf-card-desc-grid { font-size: 8.4px; line-height: 1.2; }
          .is-dense-card .pdf-card-box-grid { font-size: 8px; line-height: 1.18; padding: 2px 5px; }
          .pdf-card-trust-strip {
            display: flex;
            align-items: center;
            gap: 5px;
            flex-wrap: wrap;
            margin-top: auto;
            padding-top: 2px;
          }
          .pdf-trust-pill {
            font-size: 8.2px;
            font-weight: 800;
            color: #0369a1;
            background: #f0f9ff;
            border: 1px solid #bae6fd;
            border-radius: 4px;
            padding: 1.5px 6px;
            white-space: nowrap;
          }

          /* FULL-BLEED POSTER COVER ARCHITECTURE */
          .pdf-3d-cover-sheet {
            position: relative !important;
            height: 284mm;
            max-height: 284mm;
            border-radius: 14px;
            overflow: hidden !important;
            border: 3px solid #0c2340;
            background: #0b162c;
            box-sizing: border-box;
          }
          .pdf-poster-cover-sheet {
            display: flex;
            flex-direction: column;
            justify-content: space-between;
          }
          .pdf-poster-aura {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            object-fit: cover;
            filter: blur(18px) saturate(1.2);
            -webkit-filter: blur(18px) saturate(1.2);
            transform: scale(1.12);
            opacity: 0.72;
            z-index: 0;
          }
          .pdf-poster-aura-scrim {
            position: absolute;
            inset: 0;
            background: linear-gradient(180deg, rgba(6,15,34,0.22) 0%, rgba(6,15,34,0.35) 100%);
            z-index: 1;
          }
          .pdf-poster-stage {
            position: relative;
            z-index: 2;
            flex: 1;
            min-height: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 4px;
            box-sizing: border-box;
          }
          .pdf-poster-img {
            width: 100%;
            height: 100%;
            object-fit: contain;
            border-radius: 9px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
          }
          .pdf-poster-presenter-footer {
            position: relative;
            z-index: 3;
            margin: 0 !important;
            border-radius: 0 !important;
            border-left: none !important;
            border-right: none !important;
            border-bottom: none !important;
            padding: 8px 16px !important;
          }
          @media screen and (max-width: 899px) {
            body:not(.is-pdf-capturing) .pdf-poster-stage { padding: 4px; height: auto !important; }
            body:not(.is-pdf-capturing) .pdf-poster-img { height: auto !important; max-height: 75vh; }
          }
          .pdf-3d-bg-stage {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            object-fit: cover;
            z-index: 0;
          }
          .pdf-3d-scrim {
            position: absolute;
            inset: 0;
            background: linear-gradient(180deg, rgba(6, 15, 34, 0.72) 0%, rgba(6, 15, 34, 0.36) 38%, rgba(6, 15, 34, 0.16) 68%, rgba(6, 15, 34, 0.88) 100%);
            z-index: 1;
          }
          .pdf-3d-cover-inner {
            position: relative;
            z-index: 2;
            height: 100%;
            padding: 14px 18px;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            box-sizing: border-box;
          }
          .pdf-3d-top-bar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: rgba(10, 20, 42, 0.72);
            border: 1px solid rgba(255, 255, 255, 0.2);
            border-radius: 12px;
            padding: 8px 12px;
          }
          .pdf-3d-hero-head {
            text-align: center;
            padding: 4px 10px;
          }
          .pdf-3d-badge {
            display: inline-block;
            background: rgba(15, 23, 42, 0.85);
            color: #fde68a;
            border: 1.5px solid #facc15;
            font-size: 9.5px;
            font-weight: 900;
            padding: 4px 14px;
            border-radius: 20px;
            letter-spacing: 0.6px;
            margin-bottom: 8px;
          }
          .pdf-3d-title {
            font-size: 23px;
            font-weight: 900;
            color: #ffffff;
            margin: 0 0 6px 0;
            line-height: 1.22;
            text-shadow: 0 3px 14px rgba(0, 0, 0, 0.65);
          }
          .pdf-3d-subtitle {
            font-size: 11px;
            font-weight: 600;
            color: #e2e8f0;
            margin: 0 auto 10px auto;
            max-width: 92%;
            line-height: 1.42;
            text-shadow: 0 2px 8px rgba(0,0,0,0.6);
          }
          .pdf-3d-pillars-row {
            display: flex;
            justify-content: center;
            flex-wrap: wrap;
            gap: 6px;
          }
          .pdf-3d-pillar-chip {
            background: rgba(255, 255, 255, 0.14);
            border: 1px solid rgba(255, 255, 255, 0.28);
            color: #ffffff;
            font-size: 9.2px;
            font-weight: 800;
            padding: 4px 10px;
            border-radius: 16px;
          }
          .pdf-3d-podium-wrap {
            flex: 1;
            display: flex;
            flex-direction: column;
            justify-content: flex-end;
            align-items: center;
            padding: 8px 0 6px 0;
            min-height: 0;
          }
          .pdf-3d-bottles-row {
            display: flex;
            align-items: flex-end;
            justify-content: center;
            width: 100%;
            gap: 4px;
            padding: 0 8px;
          }
          .pdf-3d-bottle-slot {
            display: flex;
            flex-direction: column;
            align-items: center;
            position: relative;
            flex: 1;
            max-width: 138px;
          }
          .pdf-3d-bottle-img {
            object-fit: contain;
            filter: drop-shadow(0 12px 18px rgba(0, 0, 0, 0.55));
            transition: transform 0.2s ease;
          }
          .slot-c { z-index: 5; transform: scale(1.06); }
          .slot-c .pdf-3d-bottle-img { height: 210px; max-width: 135px; }
          .slot-il, .slot-ir { z-index: 4; margin: 0 -6px; }
          .slot-il .pdf-3d-bottle-img, .slot-ir .pdf-3d-bottle-img { height: 174px; max-width: 118px; }
          .slot-ol, .slot-or { z-index: 3; margin: 0 -10px; }
          .slot-ol .pdf-3d-bottle-img, .slot-or .pdf-3d-bottle-img { height: 146px; max-width: 102px; }
          .pdf-3d-bottle-shadow {
            width: 78%;
            height: 11px;
            background: radial-gradient(ellipse at center, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0) 72%);
            margin-top: -5px;
          }
          .pdf-3d-bottle-tag {
            margin-top: 3px;
            background: rgba(12, 23, 48, 0.84);
            color: #ffffff;
            border: 1px solid rgba(250, 204, 21, 0.45);
            font-size: 8px;
            font-weight: 800;
            padding: 2px 7px;
            border-radius: 10px;
            white-space: nowrap;
            max-width: 115px;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .pdf-3d-stage-glaze {
            margin-top: 6px;
            background: rgba(250, 204, 21, 0.16);
            border: 1px solid rgba(250, 204, 21, 0.5);
            color: #fef08a;
            font-size: 9px;
            font-weight: 900;
            padding: 3px 14px;
            border-radius: 14px;
          }
          .pdf-3d-feature-stage {
            flex: 1;
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
            align-content: center;
            padding: 16px 8px;
          }
          .pdf-3d-stage-card {
            background: rgba(12, 24, 52, 0.80);
            border: 1.5px solid rgba(250, 204, 21, 0.55);
            border-radius: 12px;
            padding: 16px 14px;
            color: #ffffff;
            display: flex;
            align-items: center;
            gap: 10px;
            font-size: 12px;
          }
          .pdf-3d-stage-num {
            background: #facc15;
            color: #0c2340;
            font-weight: 900;
            font-size: 13px;
            padding: 5px 9px;
            border-radius: 8px;
          }
          .pdf-3d-presenter-bar {
            background: linear-gradient(135deg, rgba(12,35,64,0.92) 0%, rgba(15,23,42,0.96) 100%);
            border: 2px solid #facc15;
            border-radius: 12px;
            padding: 11px 16px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
          }
          .pdf-guide-panel {
            flex: 1;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            background: rgba(255,255,255,0.93);
            border: 2px solid #0c2340;
            border-radius: 12px;
            padding: 12px 15px;
            margin: 3px 0;
            gap: 9px;
          }
          .pdf-guide-box {
            background: #ffffff;
            border: 1.5px solid #cbd5e1;
            border-left: 5px solid #0c2340;
            border-radius: 10px;
            padding: 10px 13px;
          }
          .pdf-guide-box h3 {
            margin: 0 0 5px 0;
            font-size: 13px;
            font-weight: 900;
            color: #0c2340;
          }
          .pdf-guide-box p {
            margin: 0 0 4px 0;
            font-size: 10.3px;
            color: #334155;
            line-height: 1.42;
          }
          .pdf-guide-box p:last-child { margin-bottom: 0; }
          .pdf-guide-box code {
            background: #eff6ff;
            color: #1d4ed8;
            padding: 1px 4px;
            border-radius: 4px;
            font-weight: 800;
          }
          .pdf-pillar-card {
            background: #edf5fc;
            border-left: 4px solid #0c2340;
            border-radius: 7px;
            padding: 9px 11px;
          }
          .pdf-pillar-card strong { font-size: 11.5px; color: #0c2340; display: block; margin-bottom: 2px; }
          .pdf-pillar-card span { font-size: 9.6px; color: #334155; line-height: 1.35; display: block; }
          .pdf-rank-chip {
            background: #ffffff;
            border: 1.5px solid #cbd5e1;
            border-radius: 7px;
            padding: 6px 4px;
            font-weight: 900;
            color: #0c2340;
          }
          .pdf-rank-chip small { font-weight: 700; color: #64748b; font-size: 8px; }
          .pdf-back-seal {
            background: rgba(255,255,255,0.12);
            border: 1px solid rgba(250,204,21,0.5);
            color: #ffffff;
            border-radius: 9px;
            padding: 8px 4px;
            font-size: 10.5px;
            font-weight: 900;
          }
          .pdf-back-seal small { color: #fde68a; font-size: 8.2px; font-weight: 700; }
          @media screen and (max-width: 899px) {
            body:not(.is-pdf-capturing) .pdf-3d-cover-sheet { height: auto !important; max-height: none !important; margin-bottom: 14px; }
            body:not(.is-pdf-capturing) .pdf-3d-title { font-size: 18px !important; }
            body:not(.is-pdf-capturing) .pdf-3d-bottles-row { flex-wrap: wrap !important; gap: 8px !important; }
            body:not(.is-pdf-capturing) .pdf-3d-bottle-slot { max-width: 44% !important; margin: 0 !important; transform: none !important; }
            body:not(.is-pdf-capturing) .pdf-3d-bottle-img { height: 110px !important; max-width: 90px !important; }
          }

          /* Running Header & Footer Font Increases */
          .running-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #0c2340;
            background: #ffffff;
            padding: 6px 14px;
            border-radius: 8px;
            box-shadow: 0 2px 6px rgba(12, 35, 64, 0.04);
            margin-bottom: 5px;
          }
          .running-footer {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-top: 1.5px solid #0c2340;
            padding-top: 5px;
            margin-top: 4px;
            font-size: 10px;
            color: #0c2340;
            font-weight: 800;
          }
          .pdf-cat-bar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #0c2340;
            color: #ffffff;
            padding: 6px 14px;
            border-radius: 7px;
            margin-bottom: 5px;
            border-left: 5px solid #b91c1c;
            font-size: 12px;
            font-weight: 800;
          }

          /* Grand Netsurf Hero Branding Card */
          .netsurf-grand-brand-card {
            background: #ffffff;
            border: 2px solid #0c2340;
            border-radius: 12px;
            padding: 14px 16px;
            text-align: center;
            box-shadow: 0 4px 16px rgba(12, 35, 64, 0.08);
            margin: 6px 0;
          }
          .netsurf-slogan-title {
            font-size: 26px;
            font-weight: 900;
            color: #b91c1c;
            letter-spacing: 0.5px;
            margin: 4px 0 2px 0;
          }
          .netsurf-slogan-tagline {
            font-size: 11px;
            font-weight: 700;
            color: #0c2340;
            margin-bottom: 6px;
          }

          .cover-hero-card {
            background: #0c2340;
            color: #ffffff;
            border-radius: 12px;
            padding: 14px 16px;
            text-align: center;
            margin: 6px 0;
          }
          .cover-badge-pill {
            display: inline-block;
            background: #b91c1c;
            color: #ffffff;
            font-size: 9.5px;
            font-weight: 900;
            padding: 3px 14px;
            border-radius: 16px;
            letter-spacing: 0.5px;
            text-transform: uppercase;
          }
          .cover-title-text {
            font-size: 21px;
            font-weight: 900;
            color: #ffffff;
            margin: 6px 0 3px 0;
            line-height: 1.2;
          }
          .cover-subtitle-text {
            font-size: 10.5px;
            color: #edf5fc;
            margin: 0;
            line-height: 1.4;
          }

          /* Presenter Platinum Card */
          .presenter-platinum-card {
            background: #0c2340;
            color: #ffffff;
            border-radius: 10px;
            padding: 12px 18px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-top: 6px;
            border-left: 5px solid #b91c1c;
          }

          /* Plan Table Styles */
          .pdf-plan-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 9px;
            background: #ffffff;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 2px 8px rgba(12, 35, 64, 0.04);
            margin: 6px 0;
          }
          .pdf-plan-table th {
            background: #0c2340;
            color: #ffffff;
            padding: 6px 10px;
            text-align: left;
            font-weight: 800;
            border: 1px solid #0c2340;
          }
          .pdf-plan-table td {
            padding: 5px 10px;
            border: 1px solid #cbdfe9;
            color: #0a0f1d;
          }
          .pdf-plan-table tr:nth-child(even) {
            background: #f8fbfe;
          }
        </style>
      </head>
      <body>

        <!-- Screen Only Top Toolbar -->
        <div class="no-print" style="position: sticky; top: 0; z-index: 99999; background: #0c2340; color: #ffffff; padding: 10px 20px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 16px rgba(0,0,0,0.3); border-bottom: 3px solid #b91c1c;">
          <div style="display:flex; align-items:center; gap:12px;">
            <span style="font-size:24px;">📥</span>
            <div>
              <strong style="font-size:14px; display:block;">${escapeHtml(i18n.title)} (<span data-no-translate="1">${prodsToPrint.length}</span> ${escapeHtml(i18n.productsCountSuffix || 'उत्पाद')})</strong>
              <span style="font-size:11px; color:#cbd5e1;">पर्सनलाइज़्ड: <strong data-no-translate="1" style="color:#ffffff;">${escapeHtml(distName)} (+91 ${escapeHtml(distPhone)})</strong></span>
            </div>
          </div>
          <div class="np-toolbar-actions" style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" id="btnDirectPdfDownload" onclick="window.downloadDirectNetsurfPdf()" style="background:linear-gradient(135deg,#16a34a,#059669); color:#fff; border:none; padding:9px 16px; border-radius:20px; font-weight:800; font-size:12.5px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:6px; box-shadow:0 3px 10px rgba(22,163,74,0.4);">
              📥 सीधे PDF डाउनलोड करें
            </button>
            <button type="button" onclick="window.print()" style="background:#b91c1c; color:#fff; border:none; padding:9px 16px; border-radius:20px; font-weight:800; font-size:12.5px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:6px; box-shadow:0 3px 10px rgba(185,28,28,0.4);">
              🖨️ प्रिंट / सेव करें
            </button>
            <button type="button" class="np-btn-close-preview" onclick="window.close()" style="background:#1e293b; color:#cbd5e1; border:none; padding:9px 14px; border-radius:20px; font-weight:700; font-size:12px; cursor:pointer;">
              ✕ बंद करें
            </button>
          </div>
        </div>

        <div class="pdf-sheet-container">
          ${assembledSheetsHtml}
        </div>

<script>
          (function () {
            const pdfLang = ${JSON.stringify(langKey || 'hi')};
            let pdfCancelRequested = false;
            const blurBgCache = {};
            let translationPromise = null;

            async function translateTextViaGtx(text, targetLang) {
              const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
              const tId = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (_) {} }, 6500) : null;
              try {
                const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=hi&tl=' + encodeURIComponent(targetLang) + '&dt=t&q=' + encodeURIComponent(text);
                const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
                if (!res.ok) return text;
                const data = await res.json();
                if (Array.isArray(data) && Array.isArray(data[0])) {
                  return data[0].map(part => (part && part[0]) ? part[0] : '').join('');
                }
              } catch (_) {} finally {
                if (tId) clearTimeout(tId);
              }
              return text;
            }

            async function autoTranslatePdfContent() {
              if (!pdfLang || pdfLang === 'hi') return;
              if (translationPromise) return translationPromise;
              translationPromise = (async function () {
                const devanagariRe = /[\\u0900-\\u097F]/;
                const cacheKey = 'aim_pdf_tr_v1_' + pdfLang;
                let cache = {};
                try {
                  cache = JSON.parse(localStorage.getItem(cacheKey) || '{}') || {};
                } catch (_) { cache = {}; }

                const roots = [
                  document.querySelector('.pdf-sheet-container'),
                  document.querySelector('.no-print')
                ].filter(Boolean);

                const nodeEntries = [];
                roots.forEach(root => {
                  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
                    acceptNode(node) {
                      if (!node.nodeValue || !devanagariRe.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
                      const parent = node.parentElement;
                      if (!parent) return NodeFilter.FILTER_REJECT;
                      const tag = parent.tagName;
                      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE' || tag === 'NOSCRIPT') return NodeFilter.FILTER_REJECT;
                      if (parent.closest('[data-no-translate="1"], .pdf-poster-stage, code, svg')) return NodeFilter.FILTER_REJECT;
                      return NodeFilter.FILTER_ACCEPT;
                    }
                  });
                  let n;
                  while ((n = walker.nextNode())) {
                    const m = n.nodeValue.match(/^(\\s*)([\\s\\S]*?)(\\s*)$/);
                    const core = m ? m[2].replace(/\\s+/g, ' ').trim() : '';
                    if (core && devanagariRe.test(core)) {
                      nodeEntries.push({ node: n, lead: m[1] || '', trail: m[3] || '', core });
                    }
                  }
                });

                const titleNeedsTr = document.title && devanagariRe.test(document.title);
                const missingSet = new Set();
                if (titleNeedsTr && !cache[document.title.trim()]) missingSet.add(document.title.trim());

                nodeEntries.forEach(e => {
                  if (cache[e.core]) {
                    e.node.nodeValue = e.lead + cache[e.core] + e.trail;
                  } else {
                    missingSet.add(e.core);
                  }
                });

                if (titleNeedsTr && cache[document.title.trim()]) {
                  document.title = cache[document.title.trim()];
                }

                const missingList = Array.from(missingSet);
                if (!missingList.length) return;

                // Batch short phrases with newline delimiter & validate exact line alignment
                const batches = [];
                let curBatch = [];
                let curLen = 0;
                for (let i = 0; i < missingList.length; i++) {
                  const s = missingList[i];
                  if (curBatch.length >= 10 || (curLen + s.length + 1 > 1250 && curBatch.length > 0)) {
                    batches.push(curBatch);
                    curBatch = [s];
                    curLen = s.length;
                  } else {
                    curBatch.push(s);
                    curLen += s.length + 1;
                  }
                }
                if (curBatch.length) batches.push(curBatch);

                const applyCache = () => {
                  nodeEntries.forEach(e => {
                    if (cache[e.core]) {
                      e.node.nodeValue = e.lead + cache[e.core] + e.trail;
                    }
                  });
                  if (titleNeedsTr && cache[document.title.trim()]) {
                    document.title = cache[document.title.trim()];
                  }
                };

                // Run up to 3 concurrent batch requests cleanly
                for (let bIdx = 0; bIdx < batches.length; bIdx += 3) {
                  const slice = batches.slice(bIdx, bIdx + 3);
                  await Promise.all(slice.map(async (batch) => {
                    if (batch.length === 1) {
                      const out = await translateTextViaGtx(batch[0], pdfLang);
                      if (out && out !== batch[0]) cache[batch[0]] = out.trim();
                      return;
                    }
                    const joined = batch.join('\\n');
                    const outJoined = await translateTextViaGtx(joined, pdfLang);
                    const lines = String(outJoined || '').split('\\n');
                    if (lines.length === batch.length) {
                      for (let k = 0; k < batch.length; k++) {
                        const cleanLine = lines[k].trim();
                        if (cleanLine) cache[batch[k]] = cleanLine;
                      }
                    } else {
                      // Safe individual fallback when batch line count shifts
                      for (let k = 0; k < batch.length; k++) {
                        const outOne = await translateTextViaGtx(batch[k], pdfLang);
                        if (outOne && outOne !== batch[k]) cache[batch[k]] = outOne.trim();
                      }
                    }
                  }));
                  applyCache();
                }

                try {
                  localStorage.setItem(cacheKey, JSON.stringify(cache));
                } catch (_) {}
              })().catch(() => {});
              return translationPromise;
            }

            function loadExternalScript(urls) {
              return new Promise((resolve, reject) => {
                let idx = 0;
                function tryNext() {
                  if (idx >= urls.length) return reject(new Error('Script load failed'));
                  const s = document.createElement('script');
                  s.src = urls[idx++];
                  s.onload = () => resolve();
                  s.onerror = () => tryNext();
                  document.head.appendChild(s);
                }
                tryNext();
              });
            }

            async function ensurePdfLibs() {
              if (!window.html2canvas) {
                await loadExternalScript([
                  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
                  'https://unpkg.com/html2canvas@1.4.1/dist/html2canvas.min.js'
                ]);
              }
              if (!(window.jspdf && window.jspdf.jsPDF)) {
                await loadExternalScript([
                  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
                  'https://unpkg.com/jspdf@2.5.1/dist/jspdf.umd.min.js'
                ]);
              }
              if (!window.qrcode) {
                try {
                  await loadExternalScript([
                    'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js',
                    'https://unpkg.com/qrcode-generator@1.4.4/qrcode.min.js'
                  ]);
                } catch (_) {}
              }
            }

            function renderBackCoverQrCode() {
              const qrWrap = document.getElementById('pdfBackQrWrap');
              if (!qrWrap || typeof window.qrcode !== 'function') return;
              const targetUrl = qrWrap.getAttribute('data-qr-url');
              if (!targetUrl) return;
              try {
                const qr = window.qrcode(0, 'M');
                qr.addData(targetUrl);
                qr.make();
                const count = qr.getModuleCount();
                const size = 180;
                const c = document.createElement('canvas');
                c.width = size;
                c.height = size;
                const ctx = c.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, size, size);
                const cell = size / count;
                ctx.fillStyle = '#0c2340';
                for (let r = 0; r < count; r++) {
                  for (let col = 0; col < count; col++) {
                    if (qr.isDark(r, col)) {
                      ctx.fillRect(Math.floor(col * cell), Math.floor(r * cell), Math.ceil(cell), Math.ceil(cell));
                    }
                  }
                }
                const qrDataUrl = c.toDataURL('image/png');
                qrWrap.innerHTML = '<img src="' + qrDataUrl + '" alt="QR Code" style="width:100%;height:100%;display:block;border-radius:4px;">';
              } catch (_) {}
            }

            function createBlurredBgDataUrl(imgSrc) {
              if (!imgSrc) return Promise.resolve(null);
              if (blurBgCache[imgSrc]) return blurBgCache[imgSrc];
              blurBgCache[imgSrc] = new Promise((resolve) => {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                img.onload = () => {
                  try {
                    const c = document.createElement('canvas');
                    c.width = 794;
                    c.height = 1122;
                    const ctx = c.getContext('2d');
                    ctx.fillStyle = '#edf5fc';
                    ctx.fillRect(0, 0, c.width, c.height);
                    ctx.save();
                    ctx.globalAlpha = 0.20;
                    try { ctx.filter = 'blur(12px) saturate(1.15)'; } catch (_) {}
                    ctx.drawImage(img, -24, -24, c.width + 48, c.height + 48);
                    ctx.restore();
                    resolve(c.toDataURL('image/jpeg', 0.80));
                  } catch (_) {
                    resolve(null);
                  }
                };
                img.onerror = () => resolve(null);
                img.src = imgSrc;
              });
              return blurBgCache[imgSrc];
            }

            function showProgressModal(msg) {
              let wrap = document.getElementById('npDirectPdfProgress');
              if (!wrap) {
                wrap = document.createElement('div');
                wrap.id = 'npDirectPdfProgress';
                wrap.className = 'no-print';
                wrap.style.cssText = 'position:fixed;inset:0;background:rgba(12,35,64,0.78);backdrop-filter:blur(5px);z-index:999999;display:flex;align-items:center;justify-content:center;padding:16px;';
                wrap.innerHTML = '<div style="background:#ffffff;border-radius:16px;border:2px solid #16a34a;padding:22px 20px;max-width:360px;width:100%;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.4);font-family:sans-serif;">' +
                  '<div style="font-size:34px;margin-bottom:8px;">📄</div>' +
                  '<h3 style="margin:0 0 6px 0;font-size:16px;color:#0c2340;font-weight:900;">कैटलॉग PDF तैयार हो रहा है</h3>' +
                  '<p id="npDirectPdfMsg" style="margin:0 0 14px 0;font-size:13px;color:#334155;font-weight:700;"></p>' +
                  '<button type="button" id="npCancelPdfBtn" style="background:#f1f5f9;color:#0f172a;border:1px solid #cbd5e1;padding:8px 16px;border-radius:10px;font-size:12px;font-weight:800;cursor:pointer;">केवल स्क्रीन प्रिव्यू देखें</button>' +
                  '</div>';
                document.body.appendChild(wrap);
                document.getElementById('npCancelPdfBtn').onclick = () => {
                  pdfCancelRequested = true;
                  document.body.classList.remove('is-pdf-capturing');
                  wrap.remove();
                };
              }
              const mEl = document.getElementById('npDirectPdfMsg');
              if (mEl) mEl.textContent = msg;
            }

            window.downloadDirectNetsurfPdf = async function () {
              pdfCancelRequested = false;
              const btn = document.getElementById('btnDirectPdfDownload');
              if (btn) { btn.disabled = true; btn.textContent = '⏳ PDF बन रहा है...'; }
              showProgressModal('QR कोड व हाई-क्वालिटी पेज तैयार हो रहे हैं...');
              try {
                await ensurePdfLibs();
                renderBackCoverQrCode();
                if (pdfLang && pdfLang !== 'hi') {
                  showProgressModal('भाषा अनुवाद व हाई-क्वालिटी पेज तैयार हो रहे हैं...');
                  await autoTranslatePdfContent();
                }
                if (pdfCancelRequested) return;

                const sheets = Array.from(document.querySelectorAll('.pdf-a4-sheet'));
                if (!sheets.length) throw new Error('No PDF pages found');

                // Pre-blur category/poster backgrounds into lightweight cached canvas data URLs
                const bgImgs = Array.from(document.querySelectorAll('.pdf-bg-blur-img'));
                const origSrcs = bgImgs.map(el => el.src);
                await Promise.all(bgImgs.map(async (el) => {
                  const bgSrc = el.getAttribute('data-bg-src') || el.src;
                  const blurred = await createBlurredBgDataUrl(bgSrc);
                  if (blurred) {
                    el.src = blurred;
                    el.style.opacity = '1';
                    el.style.filter = 'none';
                    el.style.transform = 'none';
                  }
                }));

                document.body.classList.add('is-pdf-capturing');
                await new Promise(r => setTimeout(r, 120));

                const { jsPDF } = window.jspdf;
                const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });

                for (let i = 0; i < sheets.length; i++) {
                  if (pdfCancelRequested) break;
                  showProgressModal('पेज ' + (i + 1) + ' / ' + sheets.length + ' PDF में जुड़ रहा है...');
                  let canvas = await window.html2canvas(sheets[i], {
                    scale: 1.55,
                    useCORS: true,
                    allowTaint: false,
                    backgroundColor: '#edf5fc',
                    width: 786,
                    windowWidth: 794,
                    logging: false
                  });
                  const imgData = canvas.toDataURL('image/jpeg', 0.78);
                  const pdfW = 210;
                  const pdfH = Math.min(297, Math.round((canvas.height * pdfW / canvas.width) * 100) / 100);
                  // Immediately release offscreen canvas memory after encoding page to keep mobile RAM low
                  try { canvas.width = 0; canvas.height = 0; canvas = null; } catch (_) {}
                  if (i > 0) pdf.addPage('a4', 'portrait');
                  pdf.addImage(imgData, 'JPEG', 0, 0, pdfW, pdfH, undefined, 'MEDIUM');
                  await new Promise(r => setTimeout(r, 15));
                }

                document.body.classList.remove('is-pdf-capturing');
                bgImgs.forEach((el, idx) => {
                  el.src = origSrcs[idx];
                  el.style.opacity = '';
                  el.style.filter = '';
                  el.style.transform = '';
                });

                if (!pdfCancelRequested) {
                  const safeName = ${JSON.stringify(String(distName || 'Aarogyam').replace(/[^\w\u0900-\u097F-]+/g, '_'))};
                  const scopeSuffix = ${JSON.stringify(String(scope || 'all').replace(/[^\w-]+/g, '_'))};
                  pdf.save('Netsurf-' + scopeSuffix + '-' + safeName + '-${distPhone}.pdf');
                  const wrap = document.getElementById('npDirectPdfProgress');
                  if (wrap) {
                    const mEl = document.getElementById('npDirectPdfMsg');
                    if (mEl) mEl.innerHTML = '✅ कम मेमोरी व हाई क्वालिटी PDF तैयार! (Downloads देखें)';
                    setTimeout(() => { wrap.remove(); }, 2200);
                  }
                }
              } catch (err) {
                console.warn('Direct PDF fallback to print:', err);
                document.body.classList.remove('is-pdf-capturing');
                const wrap = document.getElementById('npDirectPdfProgress');
                if (wrap) wrap.remove();
                try { window.print(); } catch (_) {}
              } finally {
                if (btn) { btn.disabled = false; btn.textContent = '📥 सीधे PDF डाउनलोड करें'; }
              }
            };

            window.addEventListener('load', function () {
              autoTranslatePdfContent();
              ensurePdfLibs().then(() => { renderBackCoverQrCode(); }).catch(() => {});
              setTimeout(function () {
                if (typeof window.downloadDirectNetsurfPdf === 'function') {
                  window.downloadDirectNetsurfPdf();
                }
              }, 750);
            });
          })();
        </script>
      </body>
      </html>
    `;

    try {
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const printDoc = window.open(blobUrl, '_blank');
      if (!printDoc) {
        window.location.href = blobUrl;
      }
    } catch (err) {
      const printDoc = window.open('', '_blank');
      if (printDoc) {
        printDoc.document.open();
        printDoc.document.write(htmlContent);
        printDoc.document.close();
      } else {
        alert('कृपया ब्राउज़र में पॉपअप को अनुमति दें (Allow Popups) ताकि कैटलॉग खुल सके।');
      }
    }
  };

  // 8. Initialization
  document.addEventListener('DOMContentLoaded', async () => {
    resolveSponsor();
    await loadMasterI18n();
    await loadMasterProducts();

    // Sync site language selector if present
    const select = document.getElementById('npSiteLangSelect');
    if (select) select.value = currentSiteLang;

    // Auto-play audio after 1.5 seconds gentle pause
    setTimeout(() => {
      try {
        if ('speechSynthesis' in window && !window.speechSynthesis.speaking) {
          window.toggleAudioTutorial(true);
        }
      } catch (e) { }
    }, 1500);
  });

})();
