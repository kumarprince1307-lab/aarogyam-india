/**
 * India States & Districts Directory (Lightweight, Zero-Egress Client Data)
 * Used by Free Lead Form & Free Lead Generation Hub
 */
(function (window) {
  'use strict';

  const INDIA_STATES_DISTRICTS = {
    "मध्य प्रदेश (Madhya Pradesh)": [
      "Indore", "Bhopal", "Rewa", "Jabalpur", "Gwalior", "Ujjain", "Sagar", "Satna", "Sidhi", "Singrauli",
      "Mauganj", "Maihar", "Dewas", "Ratlam", "Mandsaur", "Neemuch", "Khargone", "Khandwa", "Burhanpur",
      "Barwani", "Dhar", "Jhabua", "Alirajpur", "Sehore", "Vidisha", "Raisen", "Rajgarh", "Betul",
      "Narmadapuram (Hoshangabad)", "Harda", "Chhindwara", "Pandhurna", "Seoni", "Balaghat", "Mandla",
      "Dindori", "Katni", "Narsinghpur", "Damoh", "Panna", "Chhatarpur", "Tikamgarh", "Niwari",
      "Shahdol", "Umaria", "Anuppur", "Morena", "Bhind", "Sheopur", "Shivpuri", "Guna", "Ashoknagar",
      "Datia", "Agar Malwa", "Shajapur"
    ],
    "उत्तर प्रदेश (Uttar Pradesh)": [
      "Lucknow", "Varanasi", "Prayagraj", "Kanpur Nagar", "Agra", "Gorakhpur", "Meerut", "Noida (Gautam Buddha Nagar)",
      "Ghaziabad", "Jhansi", "Bareilly", "Aligarh", "Moradabad", "Saharanpur", "Mathura", "Ayodhya", "Azamgarh",
      "Jaunpur", "Mirzapur", "Sonbhadra", "Chandauli", "Ghazipur", "Ballia", "Deoria", "Kushinagar", "Maharajganj",
      "Basti", "Siddharthnagar", "Sant Kabir Nagar", "Gonda", "Bahraich", "Balrampur", "Shravasti", "Barabanki",
      "Sultanpur", "Amethi", "Raebareli", "Pratapgarh", "Kaushambi", "Fatehpur", "Banda", "Chitrakoot",
      "Hamirpur", "Mahoba", "Jalaun", "Lalitpur", "Unnao", "Hardoi", "Sitapur", "Lakhimpur Kheri",
      "Shahjahanpur", "Pilibhit", "Budaun", "Rampur", "Bijnor", "Amroha", "Sambhal", "Muzaffarnagar",
      "Shamli", "Baghpat", "Bulandshahr", "Hapur", "Etah", "Kasganj", "Aligarh", "Hathras", "Firozabad",
      "Mainpuri", "Etawah", "Auraiya", "Kannauj", "Farrukhabad", "Kanpur Dehat", "Ambedkar Nagar", "Mau"
    ],
    "महाराष्ट्र (Maharashtra)": [
      "Pune", "Mumbai", "Nagpur", "Nashik", "Thane", "Chhatrapati Sambhajinagar", "Solapur", "Kolhapur",
      "Satara", "Sangli", "Ahmednagar (Ahilyanagar)", "Jalgaon", "Dhule", "Nandurbar", "Amravati", "Akola",
      "Buldhana", "Washim", "Yavatmal", "Wardha", "Chandrapur", "Gadchiroli", "Bhandara", "Gondia",
      "Nanded", "Latur", "Beed", "Dharashiv (Osmanabad)", "Parbhani", "Hingoli", "Jalna", "Raigad",
      "Ratnagiri", "Sindhudurg", "Palghar"
    ],
    "राजस्थान (Rajasthan)": [
      "Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer", "Bikaner", "Alwar", "Bharatpur", "Sikar",
      "Jhunjhunu", "Pali", "Nagaur", "Barmer", "Jaisalmer", "Jalore", "Sirohi", "Chittorgarh", "Bhilwara",
      "Bundi", "Jhalawar", "Baran", "Tonk", "Sawai Madhopur", "Karauli", "Dholpur", "Dausa", "Hanumangarh",
      "Sri Ganganagar", "Churu", "Rajsamand", "Dungarpur", "Banswara", "Pratapgarh"
    ],
    "बिहार (Bihar)": [
      "Patna", "Gaya", "Muzaffarpur", "Bhagalpur", "Darbhanga", "Purnia", "Begusarai", "Samastipur",
      "Saran (Chhapra)", "Siwan", "Gopalganj", "East Champaran (Motihari)", "West Champaran (Bettiah)",
      "Vaishali", "Sitamarhi", "Madhubani", "Saharsa", "Madhepura", "Supaul", "Araria", "Kishanganj",
      "Katihar", "Munger", "Jamui", "Lakhisarai", "Sheikhpura", "Nalanda", "Nawada", "Aurangabad",
      "Rohtas (Sasaram)", "Kaimur", "Buxar", "Bhojpur (Ara)", "Jehanabad", "Arwal", "Banka", "Khagaria", "Sheohar"
    ],
    "गुजरात (Gujarat)": [
      "Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar", "Jamnagar", "Junagadh", "Gandhinagar",
      "Anand", "Mehsana", "Banaskantha", "Sabarkantha", "Patan", "Kutch", "Morbi", "Surendranagar",
      "Bharuch", "Navsari", "Valsad", "Kheda", "Panchmahal", "Dahod", "Amreli", "Gir Somnath", "Tapi"
    ],
    "छत्तीसगढ़ (Chhattisgarh)": [
      "Raipur", "Bilaspur", "Durg", "Bhilai", "Korba", "Rajnandgaon", "Raigarh", "Jagdalpur (Bastar)",
      "Ambikapur (Surguja)", "Dhamtari", "Mahasamund", "Janjgir-Champa", "Baloda Bazar", "Kanker",
      "Kabirdham (Kawardha)", "Mungeli", "Bemetara", "Balod", "Gariaband", "Surajpur", "Balrampur", "Jashpur"
    ],
    "हरियाणा (Haryana)": [
      "Gurugram", "Faridabad", "Hisar", "Rohtak", "Panipat", "Karnal", "Ambala", "Sonipat", "Sirsa",
      "Bhiwani", "Jind", "Kurukshetra", "Yamunanagar", "Kaithal", "Rewari", "Mahendragarh", "Jhajjar",
      "Fatehabad", "Palwal", "Panchkula", "Charkhi Dadri", "Nuh"
    ],
    "पंजाब (Punjab)": [
      "Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Bathinda", "Mohali", "Hoshiarpur", "Moga",
      "Firozpur", "Fazilka", "Sangrur", "Barnala", "Mansa", "Muktsar", "Gurdaspur", "Pathankot",
      "Kapurthala", "Tarn Taran", "Rupnagar", "Fatehgarh Sahib", "Faridkot", "Malerkotla", "SBS Nagar"
    ],
    "झारखंड (Jharkhand)": [
      "Ranchi", "Jamshedpur (East Singhbhum)", "Dhanbad", "Bokaro", "Hazaribagh", "Deoghar", "Giridih",
      "Palamu (Daltonganj)", "Garhwa", "Dumka", "Chatra", "Ramgarh", "Gumla", "Chaibasa", "Godda", "Koderma"
    ],
    "उत्तराखंड (Uttarakhand)": [
      "Dehradun", "Haridwar", "Udham Singh Nagar (Rudrapur)", "Nainital (Haldwani)", "Roorkee",
      "Pauri Garhwal", "Tehri Garhwal", "Almora", "Pithoragarh", "Chamoli", "Uttarkashi", "Bageshwar", "Champawat"
    ],
    "दिल्ली (Delhi NCR)": [
      "New Delhi", "Central Delhi", "East Delhi", "North Delhi", "South Delhi", "West Delhi",
      "North East Delhi", "North West Delhi", "South West Delhi", "Shahdara"
    ],
    "पश्चिम बंगाल (West Bengal)": [
      "Kolkata", "Howrah", "North 24 Parganas", "South 24 Parganas", "Hooghly", "Purba Bardhaman",
      "Paschim Medinipur", "Purba Medinipur", "Murshidabad", "Nadia", "Malda", "Siliguri (Darjeeling)", "Jalpaiguri", "Bankura", "Birbhum"
    ],
    "ओडिशा (Odisha)": [
      "Bhubaneswar (Khordha)", "Cuttack", "Puri", "Sambalpur", "Rourkela (Sundargarh)", "Balasore", "Berhampur (Ganjam)", "Bhadrak", "Koraput", "Mayurbhanj"
    ],
    "कर्नाटक (Karnataka)": [
      "Bengaluru", "Mysuru", "Hubballi-Dharwad", "Belagavi", "Mangaluru", "Kalaburagi", "Shivamogga", "Tumakuru", "Ballari", "Vijayapura"
    ],
    "तेलंगाना व आंध्र प्रदेश (TS & AP)": [
      "Hyderabad", "Warangal", "Nizamabad", "Karimnagar", "Visakhapatnam", "Vijayawada", "Guntur", "Tirupati", "Kurnool", "Rajahmundry"
    ],
    "तमिलनाडु व केरल (TN & Kerala)": [
      "Chennai", "Coimbatore", "Madurai", "Salem", "Tiruchirappalli", "Kochi", "Thiruvananthapuram", "Kozhikode", "Thrissur"
    ],
    "असम व पूर्वोत्तर (Assam & NE)": [
      "Guwahati (Kamrup)", "Dibrugarh", "Silchar (Cachar)", "Jorhat", "Tezpur", "Agartala", "Imphal", "Shillong", "Aizawl", "Itanagar", "Kohima", "Gangtok"
    ],
    "हिमाचल व जम्मू-कश्मीर (HP & J&K)": [
      "Shimla", "Kangra (Dharamshala)", "Mandi", "Solan", "Hamirpur (HP)", "Una", "Jammu", "Srinagar", "Kathua", "Udhampur"
    ],
    "अन्य / गोवा (Goa & UTs)": [
      "North Goa", "South Goa", "Chandigarh", "Puducherry", "Leh (Ladakh)", "Daman & Diu", "Port Blair"
    ]
  };

  function bindStateDistrictDropdowns(stateSelectEl, districtSelectEl, opts) {
    if (!stateSelectEl || !districtSelectEl) return;
    const o = opts || {};
    const states = Object.keys(INDIA_STATES_DISTRICTS);
    const defaultState = o.defaultState || 'मध्य प्रदेश (Madhya Pradesh)';

    stateSelectEl.innerHTML = (o.allowAll ? '<option value="">-- सभी राज्य --</option>' : '<option value="">-- राज्य चुनें --</option>') +
      states.map(st => `<option value="${st}">${st}</option>`).join('');

    if (defaultState && INDIA_STATES_DISTRICTS[defaultState]) {
      stateSelectEl.value = defaultState;
    }

    function fillDistricts(selectedDist) {
      const st = stateSelectEl.value;
      const list = INDIA_STATES_DISTRICTS[st] || [];
      districtSelectEl.innerHTML =
        (o.allowAll ? '<option value="">-- सभी जिले --</option>' : '<option value="">-- जिला चुनें --</option>') +
        list.map(d => `<option value="${d}">${d}</option>`).join('') +
        (o.allowCustom ? '<option value="__CUSTOM__">✍️ अन्य जिला (स्वयं लिखें)</option>' : '');

      if (selectedDist && list.includes(selectedDist)) {
        districtSelectEl.value = selectedDist;
      } else if (o.defaultDistrict && list.includes(o.defaultDistrict)) {
        districtSelectEl.value = o.defaultDistrict;
      }
    }

    stateSelectEl.addEventListener('change', () => fillDistricts(''));
    fillDistricts(o.defaultDistrict || '');
    return { fillDistricts };
  }

  window.AAROGYAM_INDIA_GEO = {
    INDIA_STATES_DISTRICTS,
    bindStateDistrictDropdowns
  };
})(window);
