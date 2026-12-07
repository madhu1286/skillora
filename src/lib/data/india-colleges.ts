export interface CollegeOption {
  name: string;
  city: string;
  state: string;
}

export const INDIA_STATES_CITIES: Record<string, string[]> = {
  "Andhra Pradesh": [
    "Visakhapatnam",
    "Vijayawada",
    "Guntur",
    "Tirupati",
    "Kurnool",
    "Nellore",
    "Kakinada",
    "Rajamahendravaram",
    "Anantapur",
    "Kadapa",
    "Eluru",
    "Ongole",
    "Bhimavaram",
    "Tadepalligudem",
    "Srikakulam",
    "Vizianagaram",
    "Chittoor",
    "Machilipatnam",
    "Narasaraopet",
    "Tenali",
  ],
  "Arunachal Pradesh": ["Itanagar", "Naharlagun", "Pasighat", "Tawang"],
  Assam: ["Guwahati", "Silchar", "Dibrugarh", "Jorhat", "Tezpur"],
  Bihar: ["Patna", "Gaya", "Bhagalpur", "Muzaffarpur", "Darbhanga", "Purnia"],
  Chhattisgarh: ["Raipur", "Bhilai", "Bilaspur", "Korba", "Durg"],
  Delhi: ["New Delhi", "Delhi", "Dwarka", "Rohini"],
  Goa: ["Panaji", "Margao", "Vasco da Gama", "Mapusa", "Ponda"],
  Gujarat: [
    "Ahmedabad",
    "Surat",
    "Vadodara",
    "Rajkot",
    "Gandhinagar",
    "Bhavnagar",
    "Jamnagar",
    "Anand",
  ],
  Haryana: [
    "Gurugram",
    "Faridabad",
    "Kurukshetra",
    "Hisar",
    "Rohtak",
    "Panipat",
    "Sonipat",
    "Ambala",
  ],
  "Himachal Pradesh": ["Shimla", "Hamirpur", "Mandi", "Solan", "Dharamshala"],
  "Jammu & Kashmir": ["Srinagar", "Jammu", "Anantnag"],
  Jharkhand: ["Ranchi", "Jamshedpur", "Dhanbad", "Bokaro", "Hazaribagh"],
  Karnataka: [
    "Bengaluru",
    "Mysuru",
    "Mangaluru",
    "Hubballi",
    "Dharwad",
    "Belagavi",
    "Kalaburagi",
    "Shivamogga",
    "Tumakuru",
    "Davanagere",
    "Udupi",
    "Manipal",
    "Ballari",
    "Hassan",
    "Bidar",
  ],
  Kerala: [
    "Thiruvananthapuram",
    "Kochi",
    "Kozhikode",
    "Thrissur",
    "Kollam",
    "Kannur",
    "Palakkad",
    "Kottayam",
  ],
  "Madhya Pradesh": ["Indore", "Bhopal", "Gwalior", "Jabalpur", "Ujjain", "Sagar"],
  Maharashtra: [
    "Mumbai",
    "Pune",
    "Nagpur",
    "Nashik",
    "Chhatrapati Sambhajinagar",
    "Thane",
    "Navi Mumbai",
    "Kolhapur",
    "Solapur",
    "Amravati",
  ],
  Manipur: ["Imphal"],
  Meghalaya: ["Shillong"],
  Mizoram: ["Aizawl"],
  Nagaland: ["Kohima", "Dimapur"],
  Odisha: ["Bhubaneswar", "Cuttack", "Rourkela", "Berhampur", "Sambalpur", "Puri"],
  Punjab: ["Chandigarh", "Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Mohali"],
  Rajasthan: ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer", "Bikaner", "Pilani"],
  Sikkim: ["Gangtok"],
  "Tamil Nadu": [
    "Chennai",
    "Coimbatore",
    "Madurai",
    "Tiruchirappalli",
    "Salem",
    "Vellore",
    "Tirunelveli",
    "Thanjavur",
    "Erode",
    "Hosur",
    "Kattankulathur",
  ],
  Telangana: [
    "Hyderabad",
    "Warangal",
    "Nizamabad",
    "Karimnagar",
    "Khammam",
    "Secunderabad",
    "Nalgonda",
    "Mahbubnagar",
  ],
  Tripura: ["Agartala"],
  "Uttar Pradesh": [
    "Noida",
    "Greater Noida",
    "Lucknow",
    "Kanpur",
    "Varanasi",
    "Prayagraj",
    "Agra",
    "Meerut",
    "Ghaziabad",
    "Aligarh",
  ],
  Uttarakhand: ["Dehradun", "Roorkee", "Haridwar", "Haldwani", "Nainital"],
  "West Bengal": [
    "Kolkata",
    "Howrah",
    "Kharagpur",
    "Durgapur",
    "Siliguri",
    "Asansol",
  ],
  Chandigarh: ["Chandigarh"],
  Puducherry: ["Puducherry", "Karaikal"],
  "Other / Outside India": ["Other"],
};

export const INDIA_STATES = Object.keys(INDIA_STATES_CITIES);

export const ALL_CITY_STATE_PAIRS: Array<{ city: string; state: string }> =
  Object.entries(INDIA_STATES_CITIES).flatMap(([state, cities]) =>
    cities.map((city) => ({ city, state }))
  );

export const INDIA_COLLEGES: CollegeOption[] = [
  // Bengaluru & Karnataka
  { name: "RV College of Engineering (RVCE)", city: "Bengaluru", state: "Karnataka" },
  { name: "BMS College of Engineering (BMSCE)", city: "Bengaluru", state: "Karnataka" },
  { name: "M.S. Ramaiah Institute of Technology (MSRIT)", city: "Bengaluru", state: "Karnataka" },
  { name: "PES University", city: "Bengaluru", state: "Karnataka" },
  { name: "Christ University", city: "Bengaluru", state: "Karnataka" },
  { name: "IIIT Bangalore", city: "Bengaluru", state: "Karnataka" },
  { name: "IISc Bangalore (Indian Institute of Science)", city: "Bengaluru", state: "Karnataka" },
  { name: "Dayananda Sagar College of Engineering (DSCE)", city: "Bengaluru", state: "Karnataka" },
  { name: "New Horizon College of Engineering", city: "Bengaluru", state: "Karnataka" },
  { name: "Bangalore Institute of Technology (BIT)", city: "Bengaluru", state: "Karnataka" },
  { name: "Reva University", city: "Bengaluru", state: "Karnataka" },
  { name: "CMR Institute of Technology", city: "Bengaluru", state: "Karnataka" },
  { name: "Nitte Meenakshi Institute of Technology (NMIT)", city: "Bengaluru", state: "Karnataka" },
  { name: "Presidency University", city: "Bengaluru", state: "Karnataka" },
  { name: "Jain (Deemed-to-be University)", city: "Bengaluru", state: "Karnataka" },
  { name: "NITK Surathkal (National Institute of Technology Karnataka)", city: "Mangaluru", state: "Karnataka" },
  { name: "Manipal Institute of Technology (MIT)", city: "Manipal", state: "Karnataka" },
  { name: "JSS Science and Technology University (SJCE)", city: "Mysuru", state: "Karnataka" },
  { name: "NIE Mysuru (National Institute of Engineering)", city: "Mysuru", state: "Karnataka" },
  { name: "KLE Technological University (BVB)", city: "Hubballi", state: "Karnataka" },
  { name: "Visvesvaraya Technological University (VTU)", city: "Belagavi", state: "Karnataka" },
  { name: "Siddaganga Institute of Technology (SIT)", city: "Tumakuru", state: "Karnataka" },

  // Andhra Pradesh
  { name: "Andhra University College of Engineering", city: "Visakhapatnam", state: "Andhra Pradesh" },
  { name: "GITAM (Gandhi Institute of Technology and Management)", city: "Visakhapatnam", state: "Andhra Pradesh" },
  { name: "Gayatri Vidya Parishad College of Engineering (GVPCE)", city: "Visakhapatnam", state: "Andhra Pradesh" },
  { name: "ANITS (Anil Neerukonda Institute of Technology & Sciences)", city: "Visakhapatnam", state: "Andhra Pradesh" },
  { name: "Vignan's Institute of Information Technology (VIIT)", city: "Visakhapatnam", state: "Andhra Pradesh" },
  { name: "KL University (Koneru Lakshmaiah Education Foundation)", city: "Vijayawada", state: "Andhra Pradesh" },
  { name: "VR Siddhartha Engineering College", city: "Vijayawada", state: "Andhra Pradesh" },
  { name: "PVP Siddhartha Institute of Technology", city: "Vijayawada", state: "Andhra Pradesh" },
  { name: "SRM University AP", city: "Vijayawada", state: "Andhra Pradesh" },
  { name: "VIT-AP University", city: "Vijayawada", state: "Andhra Pradesh" },
  { name: "RVR & JC College of Engineering", city: "Guntur", state: "Andhra Pradesh" },
  { name: "Vignan's Foundation for Science, Technology & Research", city: "Guntur", state: "Andhra Pradesh" },
  { name: "Vasireddy Venkatadri Institute of Technology (VVIT)", city: "Guntur", state: "Andhra Pradesh" },
  { name: "JNTU Kakinada (JNTUK)", city: "Kakinada", state: "Andhra Pradesh" },
  { name: "Aditya Engineering College", city: "Kakinada", state: "Andhra Pradesh" },
  { name: "IIT Tirupati", city: "Tirupati", state: "Andhra Pradesh" },
  { name: "SV University College of Engineering (SVUCE)", city: "Tirupati", state: "Andhra Pradesh" },
  { name: "Mohan Babu University (Sree Vidyanikethan)", city: "Tirupati", state: "Andhra Pradesh" },
  { name: "JNTU Anantapur (JNTUA)", city: "Anantapur", state: "Andhra Pradesh" },
  { name: "NIT Andhra Pradesh", city: "Tadepalligudem", state: "Andhra Pradesh" },
  { name: "SRKR Engineering College", city: "Bhimavaram", state: "Andhra Pradesh" },
  { name: "Vishnu Institute of Technology", city: "Bhimavaram", state: "Andhra Pradesh" },
  { name: "G. Pulla Reddy Engineering College (GPREC)", city: "Kurnool", state: "Andhra Pradesh" },
  { name: "RGUKT IIIT Nuzvid", city: "Vijayawada", state: "Andhra Pradesh" },
  { name: "GMR Institute of Technology (GMRIT)", city: "Vizianagaram", state: "Andhra Pradesh" },
  { name: "NSRIT (Nadimpalli Satyanarayana Raju Institute of Technology)", city: "Visakhapatnam", state: "Andhra Pradesh" },
  { name: "Raghu Engineering College", city: "Visakhapatnam", state: "Andhra Pradesh" },
  { name: "Raghu Institute of Technology", city: "Visakhapatnam", state: "Andhra Pradesh" },
  { name: "MVGR College of Engineering", city: "Vizianagaram", state: "Andhra Pradesh" },
  { name: "Lendi Institute of Engineering and Technology", city: "Vizianagaram", state: "Andhra Pradesh" },
  { name: "Vignan's Institute of Engineering for Women (VIEW)", city: "Visakhapatnam", state: "Andhra Pradesh" },
  { name: "IIM Visakhapatnam", city: "Visakhapatnam", state: "Andhra Pradesh" },
  { name: "NRI Institute of Technology", city: "Vijayawada", state: "Andhra Pradesh" },
  { name: "Prasad V. Potluri Siddhartha Institute of Technology (PVPSIT)", city: "Vijayawada", state: "Andhra Pradesh" },

  // Telangana
  { name: "IIT Hyderabad", city: "Hyderabad", state: "Telangana" },
  { name: "IIIT Hyderabad", city: "Hyderabad", state: "Telangana" },
  { name: "JNTU Hyderabad (JNTUH)", city: "Hyderabad", state: "Telangana" },
  { name: "Osmania University College of Engineering", city: "Hyderabad", state: "Telangana" },
  { name: "CBIT (Chaitanya Bharathi Institute of Technology)", city: "Hyderabad", state: "Telangana" },
  { name: "Vasavi College of Engineering", city: "Hyderabad", state: "Telangana" },
  { name: "VNR Vignana Jyothi Institute of Engineering and Technology", city: "Hyderabad", state: "Telangana" },
  { name: "Gokaraju Rangaraju Institute of Engineering & Technology (GRIET)", city: "Hyderabad", state: "Telangana" },
  { name: "CVR College of Engineering", city: "Hyderabad", state: "Telangana" },
  { name: "MVSR Engineering College", city: "Hyderabad", state: "Telangana" },
  { name: "Malla Reddy Engineering College", city: "Hyderabad", state: "Telangana" },
  { name: "Mahindra University", city: "Hyderabad", state: "Telangana" },
  { name: "BITS Pilani Hyderabad Campus", city: "Hyderabad", state: "Telangana" },
  { name: "NIT Warangal", city: "Warangal", state: "Telangana" },
  { name: "Kakatiya Institute of Technology & Science (KITS)", city: "Warangal", state: "Telangana" },

  // Tamil Nadu
  { name: "IIT Madras", city: "Chennai", state: "Tamil Nadu" },
  { name: "Anna University (CEG Campus)", city: "Chennai", state: "Tamil Nadu" },
  { name: "SSN College of Engineering", city: "Chennai", state: "Tamil Nadu" },
  { name: "SRM Institute of Science and Technology", city: "Kattankulathur", state: "Tamil Nadu" },
  { name: "Sathyabama Institute of Science and Technology", city: "Chennai", state: "Tamil Nadu" },
  { name: "Rajalakshmi Engineering College", city: "Chennai", state: "Tamil Nadu" },
  { name: "VIT Vellore (Vellore Institute of Technology)", city: "Vellore", state: "Tamil Nadu" },
  { name: "NIT Tiruchirappalli (NITT)", city: "Tiruchirappalli", state: "Tamil Nadu" },
  { name: "PSG College of Technology", city: "Coimbatore", state: "Tamil Nadu" },
  { name: "Amrita Vishwa Vidyapeetham", city: "Coimbatore", state: "Tamil Nadu" },
  { name: "Coimbatore Institute of Technology (CIT)", city: "Coimbatore", state: "Tamil Nadu" },
  { name: "Kumaraguru College of Technology", city: "Coimbatore", state: "Tamil Nadu" },
  { name: "Thiagarajar College of Engineering (TCE)", city: "Madurai", state: "Tamil Nadu" },
  { name: "SASTRA Deemed University", city: "Thanjavur", state: "Tamil Nadu" },

  // Kerala
  { name: "NIT Calicut", city: "Kozhikode", state: "Kerala" },
  { name: "College of Engineering Trivandrum (CET)", city: "Thiruvananthapuram", state: "Kerala" },
  { name: "CUSAT (Cochin University of Science and Technology)", city: "Kochi", state: "Kerala" },
  { name: "Model Engineering College (MEC)", city: "Kochi", state: "Kerala" },
  { name: "Government Engineering College Thrissur", city: "Thrissur", state: "Kerala" },

  // Maharashtra
  { name: "IIT Bombay", city: "Mumbai", state: "Maharashtra" },
  { name: "VJTI Mumbai (Veermata Jijabai Technological Institute)", city: "Mumbai", state: "Maharashtra" },
  { name: "Sardar Patel Institute of Technology (SPIT)", city: "Mumbai", state: "Maharashtra" },
  { name: "DJ Sanghvi College of Engineering", city: "Mumbai", state: "Maharashtra" },
  { name: "KJ Somaiya College of Engineering", city: "Mumbai", state: "Maharashtra" },
  { name: "NMIMS University", city: "Mumbai", state: "Maharashtra" },
  { name: "COEP Technological University (College of Engineering Pune)", city: "Pune", state: "Maharashtra" },
  { name: "PICT (Pune Institute of Computer Technology)", city: "Pune", state: "Maharashtra" },
  { name: "VIT Pune (Vishwakarma Institute of Technology)", city: "Pune", state: "Maharashtra" },
  { name: "MIT World Peace University (MIT-WPU)", city: "Pune", state: "Maharashtra" },
  { name: "Symbiosis Institute of Technology", city: "Pune", state: "Maharashtra" },
  { name: "VNIT Nagpur", city: "Nagpur", state: "Maharashtra" },

  // Delhi / NCR / UP / North
  { name: "IIT Delhi", city: "New Delhi", state: "Delhi" },
  { name: "Delhi Technological University (DTU)", city: "Delhi", state: "Delhi" },
  { name: "Netaji Subhas University of Technology (NSUT)", city: "New Delhi", state: "Delhi" },
  { name: "IIIT Delhi", city: "New Delhi", state: "Delhi" },
  { name: "University of Delhi (DU)", city: "New Delhi", state: "Delhi" },
  { name: "Jamia Millia Islamia", city: "New Delhi", state: "Delhi" },
  { name: "Amity University", city: "Noida", state: "Uttar Pradesh" },
  { name: "Jaypee Institute of Information Technology (JIIT)", city: "Noida", state: "Uttar Pradesh" },
  { name: "Galgotias University", city: "Greater Noida", state: "Uttar Pradesh" },
  { name: "Bennett University", city: "Greater Noida", state: "Uttar Pradesh" },
  { name: "IIT Kanpur", city: "Kanpur", state: "Uttar Pradesh" },
  { name: "IIT BHU Varanasi", city: "Varanasi", state: "Uttar Pradesh" },
  { name: "MNNIT Allahabad", city: "Prayagraj", state: "Uttar Pradesh" },
  { name: "IIT Roorkee", city: "Roorkee", state: "Uttarakhand" },
  { name: "Graphic Era University", city: "Dehradun", state: "Uttarakhand" },
  { name: "Punjab Engineering College (PEC)", city: "Chandigarh", state: "Chandigarh" },
  { name: "Chandigarh University", city: "Mohali", state: "Punjab" },
  { name: "Lovely Professional University (LPU)", city: "Jalandhar", state: "Punjab" },
  { name: "Thapar Institute of Engineering & Technology", city: "Patiala", state: "Punjab" },
  { name: "NIT Kurukshetra", city: "Kurukshetra", state: "Haryana" },

  // West / Central / East
  { name: "IIT Gandhinagar", city: "Gandhinagar", state: "Gujarat" },
  { name: "DAIICT Gandhinagar", city: "Gandhinagar", state: "Gujarat" },
  { name: "SVNIT Surat", city: "Surat", state: "Gujarat" },
  { name: "Nirma University", city: "Ahmedabad", state: "Gujarat" },
  { name: "BITS Pilani", city: "Pilani", state: "Rajasthan" },
  { name: "MNIT Jaipur", city: "Jaipur", state: "Rajasthan" },
  { name: "Manipal University Jaipur", city: "Jaipur", state: "Rajasthan" },
  { name: "IIT Kharagpur", city: "Kharagpur", state: "West Bengal" },
  { name: "Jadavpur University", city: "Kolkata", state: "West Bengal" },
  { name: "NIT Durgapur", city: "Durgapur", state: "West Bengal" },
  { name: "NIT Rourkela", city: "Rourkela", state: "Odisha" },
  { name: "KIIT University", city: "Bhubaneswar", state: "Odisha" },
  { name: "IIT Guwahati", city: "Guwahati", state: "Assam" },
  { name: "IIT Patna", city: "Patna", state: "Bihar" },
  { name: "MANIT Bhopal", city: "Bhopal", state: "Madhya Pradesh" },
  { name: "IIT Indore", city: "Indore", state: "Madhya Pradesh" },
  { name: "BIT Mesra", city: "Ranchi", state: "Jharkhand" },
];

const STATE_ALIASES: Record<string, string> = {
  ap: "Andhra Pradesh",
  "andhra pradesh": "Andhra Pradesh",
  ts: "Telangana",
  telangana: "Telangana",
  ka: "Karnataka",
  karnataka: "Karnataka",
  tn: "Tamil Nadu",
  "tamil nadu": "Tamil Nadu",
  kl: "Kerala",
  kerala: "Kerala",
  mh: "Maharashtra",
  maharashtra: "Maharashtra",
  dl: "Delhi",
  delhi: "Delhi",
  "new delhi": "Delhi",
  "nct of delhi": "Delhi",
  up: "Uttar Pradesh",
  "uttar pradesh": "Uttar Pradesh",
  gj: "Gujarat",
  gujarat: "Gujarat",
  rj: "Rajasthan",
  rajasthan: "Rajasthan",
  wb: "West Bengal",
  "west bengal": "West Bengal",
  od: "Odisha",
  orissa: "Odisha",
  odisha: "Odisha",
  pb: "Punjab",
  punjab: "Punjab",
  hr: "Haryana",
  haryana: "Haryana",
  mp: "Madhya Pradesh",
  "madhya pradesh": "Madhya Pradesh",
  ga: "Goa",
  goa: "Goa",
  as: "Assam",
  assam: "Assam",
  br: "Bihar",
  bihar: "Bihar",
  jh: "Jharkhand",
  jharkhand: "Jharkhand",
  uk: "Uttarakhand",
  uttarakhand: "Uttarakhand",
  ch: "Chandigarh",
  chandigarh: "Chandigarh",
};

export function matchIndianState(raw: string | undefined | null): string {
  const cleaned = (raw || "").trim();
  if (!cleaned) return "";
  const lower = cleaned.toLowerCase();
  if (STATE_ALIASES[lower]) return STATE_ALIASES[lower];
  const exact = Object.keys(INDIA_STATES_CITIES).find(
    (s) => s.toLowerCase() === lower
  );
  if (exact) return exact;
  const partial = Object.keys(INDIA_STATES_CITIES).find(
    (s) => lower.includes(s.toLowerCase()) || s.toLowerCase().includes(lower)
  );
  return partial || cleaned;
}

export function filterLocalColleges(opts: {
  query?: string;
  city?: string;
  state?: string;
  limit?: number;
}): CollegeOption[] {
  const q = (opts.query || "").trim().toLowerCase();
  const city = (opts.city || "").trim().toLowerCase();
  const state = matchIndianState(opts.state || "").toLowerCase();
  const limit = opts.limit ?? 20;

  const filtered = INDIA_COLLEGES.filter((c) => {
    if (!q) {
      if (city) {
        return (
          c.city.toLowerCase().includes(city) ||
          city.includes(c.city.toLowerCase())
        );
      }
      if (state) {
        return c.state.toLowerCase() === state;
      }
      return true;
    }
    return (
      c.name.toLowerCase().includes(q) ||
      c.city.toLowerCase().includes(q) ||
      c.state.toLowerCase().includes(q)
    );
  });

  const scored = filtered.map((c) => {
    let score = 0;
    const cName = c.name.toLowerCase();
    const cCity = c.city.toLowerCase();
    const cState = c.state.toLowerCase();
    if (q) {
      if (cName.startsWith(q)) score += 6;
      else if (cName.includes(q)) score += 4;
      if (cCity.includes(q)) score += 2;
    }
    if (city && (cCity === city || cCity.includes(city) || city.includes(cCity))) {
      score += 5;
    }
    if (state && cState === state) {
      score += 3;
    }
    return { college: c, score };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.college);
}
