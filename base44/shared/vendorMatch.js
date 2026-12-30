// Lets Kharis (the support chat) answer "find me a photographer" style questions by
// matching the visitor's words to Khareus's vendor categories and Ghana place names,
// then looking up real approved listings — never by asking the AI to invent vendors.
// Keep CATEGORY_LABELS and the slugging logic here in sync with the frontend's own
// src/lib/vendorPendingChanges.js (CATEGORY_LABELS) and src/utils/vendorUrl.js (getVendorUrl).

export const CATEGORY_LABELS = {
  event_planner: "Event Planners", bridal_fashion: "Fashion & Accessories",
  beauty_personal_care: "Beauty & Personal Care", decor_logistics: "Décor", logistics: "Logistics",
  event_grounds: "Event Grounds", photography_videography: "Photography & Videography",
  design_creatives: "Design & Creatives", catering: "Catering", jewellery: "Jewellery",
  honeymoon_packages: "Honeymoon Packages", music_karaoke_mc: "Music / Karaoke / MCs",
  car_rentals: "Car Rentals", social_media_support: "Social Media Support", ushers: "Ushers",
  dance_tutorials: "Dance Tutorials", rent_a_team: "Rent-a-Team", gifts: "Gifts",
  babies_baby_showers: "Babies & Baby Showers", conference_facilities: "Conference Facilities",
  rapporteur_services: "Rapporteur Services", caskets: "Caskets",
  catering_drinks: "Catering & Drinks", wreaths: "Wreaths", others: "Other Services",
};

// Words and phrases a visitor might actually type, per category. Not exhaustive —
// this only needs to catch common phrasing, not parse arbitrary English.
const CATEGORY_SYNONYMS = {
  event_planner: ["event planner", "wedding planner", "party planner", "planner", "coordinator"],
  bridal_fashion: ["bridal", "wedding dress", "wedding gown", "gown", "tailor", "seamstress", "kente", "aso ebi", "asoebi", "attire", "outfit", "fashion designer"],
  beauty_personal_care: ["makeup", "mua", "hairstylist", "hair stylist", "beautician", "beauty", "spa", "nails", "barber"],
  decor_logistics: ["decor", "décor", "decoration", "decorator", "tent", "canopy", "backdrop", "balloon"],
  logistics: ["logistics", "rigging", "event setup", "cooling", "air cooler", "air conditioner", "mist fan", "industrial fan", "standing fan", "fan rental", "fan hire", "chairs", "chair rental", "chair hire", "table rental", "table hire"],
  event_grounds: ["venue", "event ground", "event grounds", "hall for", "garden venue", "event center", "event centre"],
  photography_videography: ["photographer", "photography", "photo shoot", "photoshoot", "videographer", "videography", "cinematography", "drone footage"],
  design_creatives: ["graphic designer", "invitation design", "branding", "stationery", "illustrator"],
  catering: ["caterer", "catering", "chef for", "small chops", "baker", "bakery", "cupcake", "cake maker", "cake vendor"],
  jewellery: ["jewellery", "jewelry", "jeweller", "wedding bands", "wedding rings"],
  honeymoon_packages: ["honeymoon", "destination package"],
  music_karaoke_mc: ["dj", "emcee", " mc ", "live band", "karaoke", "sound system", "saxophonist", "drummer", "master of ceremonies"],
  car_rentals: ["car rental", "car hire", "limo", "limousine", "bridal car", "wedding car", "shuttle bus", "bus rental"],
  social_media_support: ["social media", "content creator", "livestream", "live stream"],
  ushers: ["usher"],
  dance_tutorials: ["dance class", "dance lessons", "choreographer", "first dance"],
  rent_a_team: ["event staff", "waitstaff", "wait staff", "event crew", "rent a team"],
  conference_facilities: ["conference hall", "conference venue", "boardroom"],
  rapporteur_services: ["rapporteur", "minute taker", "note taker"],
  caskets: ["casket", "coffin"],
  catering_drinks: ["bartender", "bar service", "mixologist", "drinks vendor"],
  wreaths: ["wreath", "funeral flowers", "floral tribute"],
  gifts: ["gift vendor", "party favor", "party favour", "souvenir"],
  babies_baby_showers: ["baby shower", "gender reveal", "christening"],
};

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Every matching category, most-specific phrase first, deduplicated. Word-boundary
// matched so "van" inside "Advance" can't fire "car rentals", etc.
export function matchCategories(text) {
  const lower = ` ${String(text || "").toLowerCase()} `;
  const found = [];
  for (const [category, phrases] of Object.entries(CATEGORY_SYNONYMS)) {
    for (const phrase of phrases) {
      const re = new RegExp(`\\b${escapeRegExp(phrase.trim())}`, "i");
      if (re.test(lower)) { found.push(category); break; }
    }
  }
  return found;
}

// Common Ghana place names, longest first so "East Legon" wins over a bare "Legon".
const GHANA_PLACES = [
  "Airport Residential", "East Legon", "Cape Coast", "Spintex", "Tamale", "Takoradi",
  "Koforidua", "Sekondi", "Ashaiman", "Achimota", "Kumasi", "Obuasi", "Sunyani",
  "Techiman", "Dansoman", "Teshie", "Nungua", "Madina", "Kasoa", "Haatso", "Lapaz",
  "Tesano", "Adenta", "Osu", "Tema", "Accra", "Ho",
];

export function matchLocation(text) {
  const lower = String(text || "").toLowerCase();
  const hit = GHANA_PLACES.find((place) => lower.includes(place.toLowerCase()));
  return hit || null;
}

// Mirrors src/utils/vendorUrl.js's getVendorUrl so chat results link to the same
// address the rest of the site uses.
export function vendorUrl(vendor) {
  if (!vendor?.id) return "/";
  const name = String(vendor.business_name || "vendor")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `/vendor/${name}-${vendor.id.slice(-8)}`;
}
