// Which occasion sections a vendor's photos suit.
//
// Many vendors tick every occasion, but their photos usually show one kind of event:
// a wedding planner's gallery is weddings, a casket maker's is funerals. On showcase
// sections (the homepage) we only show a vendor under an occasion its photos fit, so
// wedding photos never appear under Funerals and funeral photos never under Weddings.
// Vendors still appear under every occasion they ticked when someone browses it.

// Businesses whose photos read as any occasion: food, drinks, staff, cars, sound.
const NEUTRAL = new Set([
  "catering",
  "catering_drinks",
  "ushers",
  "car_rentals",
  "rent_a_team",
  "music_karaoke_mc",
  "rapporteur_services",
  "conference_facilities",
  "others",
]);

// Funeral-specific offerings.
const FUNERAL_ONLY = new Set(["caskets", "wreaths"]);

// Offerings that show a vendor really works conferences (venues, rapporteurs).
const CONFERENCE = new Set(["conference_facilities", "rapporteur_services"]);

// A business named for weddings belongs with weddings, whatever else it ticked.
const WEDDING_NAME = /\b(wedding|bridal|bride)/i;

const asList = (value) => (Array.isArray(value) ? value : value ? [value] : []);

/** True when this vendor's photos are a good fit to represent the given occasion. */
export function fitsOccasion(vendor, occasion) {
  const categories = asList(vendor?.category);
  if (occasion === "funeral") {
    if (WEDDING_NAME.test(vendor?.business_name || "")) return false;
    if (categories.some((c) => FUNERAL_ONLY.has(c))) return true;
    return categories.length > 0 && categories.every((c) => NEUTRAL.has(c));
  }
  if (categories.some((c) => FUNERAL_ONLY.has(c))) return false;
  if (occasion === "conference") {
    if (WEDDING_NAME.test(vendor?.business_name || "")) return false;
    if (categories.some((c) => CONFERENCE.has(c))) return true;
    return categories.length > 0 && categories.every((c) => NEUTRAL.has(c));
  }
  return true;
}
