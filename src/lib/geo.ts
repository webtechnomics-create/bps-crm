/** Indian states / UTs and a city → state lookup, so a lead that only gives a city still gets its state. */

export const INDIAN_STATES = [
  "Rajasthan",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Chandigarh",
  "Puducherry",
  "Andaman and Nicobar Islands",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Lakshadweep",
];

const STATE_ALIASES: Record<string, string> = {
  rj: "Rajasthan", raj: "Rajasthan", rajasthan: "Rajasthan",
  mp: "Madhya Pradesh", "m.p.": "Madhya Pradesh", "madhya pradesh": "Madhya Pradesh",
  up: "Uttar Pradesh", "u.p.": "Uttar Pradesh", "uttar pradesh": "Uttar Pradesh",
  uk: "Uttarakhand", uttaranchal: "Uttarakhand",
  gj: "Gujarat", guj: "Gujarat",
  mh: "Maharashtra", maha: "Maharashtra",
  hr: "Haryana", pb: "Punjab", dl: "Delhi", "new delhi": "Delhi", ncr: "Delhi",
  hp: "Himachal Pradesh", jk: "Jammu and Kashmir", "j&k": "Jammu and Kashmir", "jammu & kashmir": "Jammu and Kashmir",
  wb: "West Bengal", tn: "Tamil Nadu", ka: "Karnataka", kl: "Kerala", ap: "Andhra Pradesh", ts: "Telangana", tg: "Telangana",
  cg: "Chhattisgarh", ct: "Chhattisgarh", jh: "Jharkhand", br: "Bihar", or: "Odisha", orissa: "Odisha", od: "Odisha", as: "Assam",
};

// Cities a Kishangarh school's leads are likely to come from, plus the major cities of each state.
const CITY_STATE: Record<string, string> = {
  // Rajasthan
  kishangarh: "Rajasthan", madanganj: "Rajasthan", "madanganj kishangarh": "Rajasthan", ajmer: "Rajasthan", jaipur: "Rajasthan", beawar: "Rajasthan",
  nasirabad: "Rajasthan", pushkar: "Rajasthan", roopangarh: "Rajasthan", rupangarh: "Rajasthan", arain: "Rajasthan", kekri: "Rajasthan",
  sarwar: "Rajasthan", bandarsindri: "Rajasthan", "bandar sindri": "Rajasthan", silora: "Rajasthan", tilonia: "Rajasthan", harmara: "Rajasthan",
  gegal: "Rajasthan", makrana: "Rajasthan", nagaur: "Rajasthan", kuchaman: "Rajasthan", "kuchaman city": "Rajasthan", parbatsar: "Rajasthan",
  merta: "Rajasthan", "merta city": "Rajasthan", didwana: "Rajasthan", dudu: "Rajasthan", phagi: "Rajasthan", sambhar: "Rajasthan",
  phulera: "Rajasthan", malpura: "Rajasthan", tonk: "Rajasthan", bhilwara: "Rajasthan", vijaynagar: "Rajasthan", bijainagar: "Rajasthan",
  gulabpura: "Rajasthan", shahpura: "Rajasthan", jodhpur: "Rajasthan", udaipur: "Rajasthan", kota: "Rajasthan", bikaner: "Rajasthan",
  alwar: "Rajasthan", sikar: "Rajasthan", jhunjhunu: "Rajasthan", churu: "Rajasthan", pali: "Rajasthan", chittorgarh: "Rajasthan",
  bundi: "Rajasthan", "sawai madhopur": "Rajasthan", bharatpur: "Rajasthan", dausa: "Rajasthan", barmer: "Rajasthan", jaisalmer: "Rajasthan",
  "sri ganganagar": "Rajasthan", ganganagar: "Rajasthan", hanumangarh: "Rajasthan", jhalawar: "Rajasthan", baran: "Rajasthan",
  rajsamand: "Rajasthan", sirohi: "Rajasthan", "mount abu": "Rajasthan", jalore: "Rajasthan", banswara: "Rajasthan", dungarpur: "Rajasthan",
  pratapgarh: "Rajasthan", karauli: "Rajasthan", dholpur: "Rajasthan",
  // Other states (main cities)
  delhi: "Delhi", "new delhi": "Delhi", gurgaon: "Haryana", gurugram: "Haryana", faridabad: "Haryana", rohtak: "Haryana", hisar: "Haryana",
  panipat: "Haryana", noida: "Uttar Pradesh", ghaziabad: "Uttar Pradesh", lucknow: "Uttar Pradesh", kanpur: "Uttar Pradesh", agra: "Uttar Pradesh",
  mathura: "Uttar Pradesh", varanasi: "Uttar Pradesh", prayagraj: "Uttar Pradesh", allahabad: "Uttar Pradesh", meerut: "Uttar Pradesh",
  bareilly: "Uttar Pradesh", aligarh: "Uttar Pradesh", ahmedabad: "Gujarat", surat: "Gujarat", vadodara: "Gujarat", rajkot: "Gujarat",
  gandhinagar: "Gujarat", mumbai: "Maharashtra", pune: "Maharashtra", nagpur: "Maharashtra", nashik: "Maharashtra", thane: "Maharashtra",
  indore: "Madhya Pradesh", bhopal: "Madhya Pradesh", gwalior: "Madhya Pradesh", jabalpur: "Madhya Pradesh", ujjain: "Madhya Pradesh",
  neemuch: "Madhya Pradesh", mandsaur: "Madhya Pradesh", ratlam: "Madhya Pradesh", chandigarh: "Chandigarh", ludhiana: "Punjab",
  amritsar: "Punjab", jalandhar: "Punjab", patiala: "Punjab", dehradun: "Uttarakhand", haridwar: "Uttarakhand", shimla: "Himachal Pradesh",
  kolkata: "West Bengal", patna: "Bihar", ranchi: "Jharkhand", raipur: "Chhattisgarh", bhubaneswar: "Odisha", guwahati: "Assam",
  bengaluru: "Karnataka", bangalore: "Karnataka", mysuru: "Karnataka", chennai: "Tamil Nadu", coimbatore: "Tamil Nadu", hyderabad: "Telangana",
  visakhapatnam: "Andhra Pradesh", vijayawada: "Andhra Pradesh", kochi: "Kerala", thiruvananthapuram: "Kerala", goa: "Goa", panaji: "Goa",
  srinagar: "Jammu and Kashmir", jammu: "Jammu and Kashmir",
};

const titleCase = (s: string) =>
  s
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

/** "RJ", "raj.", "rajasthan " → "Rajasthan". Unknown text is kept, tidied. */
export function normalizeState(raw?: string | null): string | null {
  if (!raw) return null;
  const k = raw.toLowerCase().replace(/_/g, " ").replace(/\s+/g, " ").trim().replace(/\.$/, "");
  if (!k) return null;
  if (STATE_ALIASES[k]) return STATE_ALIASES[k];
  const exact = INDIAN_STATES.find((s) => s.toLowerCase() === k);
  return exact ?? titleCase(raw.replace(/_/g, " "));
}

export function normalizeCity(raw?: string | null): string | null {
  if (!raw) return null;
  const s = raw.replace(/_/g, " ").replace(/\s+/g, " ").trim().replace(/[,.]$/, "");
  return s ? titleCase(s) : null;
}

/** State for a known city; also understands "Ajmer, Rajasthan" style text. */
export function guessState(city?: string | null): string | null {
  if (!city) return null;
  const parts = city.toLowerCase().split(/[,/-]/).map((p) => p.trim()).filter(Boolean);
  for (const p of parts.slice().reverse()) {
    if (STATE_ALIASES[p]) return STATE_ALIASES[p];
    const st = INDIAN_STATES.find((s) => s.toLowerCase() === p);
    if (st) return st;
  }
  for (const p of parts) if (CITY_STATE[p]) return CITY_STATE[p];
  return null;
}

/** Fills city / state from whatever the form gave: separate fields, "City, State", or only an area / village. */
export function resolveLocation(input: { city?: string | null; state?: string | null; area?: string | null }) {
  let city = normalizeCity(input.city?.split(",")[0]);
  let state = normalizeState(input.state) ?? guessState(input.city);
  if (!city && input.area && CITY_STATE[input.area.toLowerCase().trim()]) city = normalizeCity(input.area);
  if (!state) state = guessState(city) ?? guessState(input.area);
  if (city && /^(madanganj|madanganj kishangarh)$/i.test(city)) city = "Kishangarh";
  return { city, state };
}
