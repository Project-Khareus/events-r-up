import { useMemo } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck, MessageCircle, Wallet } from "lucide-react";
import { getVendorUrl } from "@/utils/vendorUrl";
import { formatVendorLocationsShort } from "@/components/utils/vendorLocations";

// Categories whose photos tend to show finished events rather than logos or flyers.
const VISUAL_CATEGORIES = new Set([
  "photography_videography", "decor_logistics", "event_grounds", "event_planner",
  "bridal_fashion", "beauty_personal_care", "catering", "jewellery",
]);

// Four real vendors for the hero: well rated, with several photos, from different categories.
// The pick is stable for a day so the hero doesn't change on every refresh.
function pickShowcase(vendors) {
  const day = Math.floor(Date.now() / 86400000);
  const scored = vendors
    // Khareus' own listing isn't a vendor showcase.
    .filter((v) => !/khareus/i.test(v.business_name || ""))
    .filter((v) => (v.gallery_images || []).length >= 2 || v.image_url)
    .map((v) => {
      const categories = Array.isArray(v.category) ? v.category : [v.category];
      const gallery = (v.gallery_images || []).length;
      const score = (v.rating || 0) + Math.min(gallery, 10) / 4 + (categories.some((c) => VISUAL_CATEGORIES.has(c)) ? 2 : 0);
      const tiebreak = (parseInt(String(v.id).slice(-6), 16) + day) % 97;
      return { vendor: v, category: categories[0], score: score + tiebreak / 1000 };
    })
    .sort((a, b) => b.score - a.score);
  const seen = new Set();
  const picked = [];
  for (const entry of scored) {
    if (seen.has(entry.category)) continue;
    seen.add(entry.category);
    picked.push(entry.vendor);
    if (picked.length === 4) break;
  }
  return picked;
}

function showcaseImage(vendor) {
  // A gallery photo usually shows real work; the cover is often a logo.
  return (vendor.gallery_images || [])[0] || vendor.image_url;
}

// The headline is split so one phrase can be set in gold italic.
const COPY = {
  local: {
    title: ["Ghana's event vendors, ", "properly introduced", "."],
    body: "Every listing is read and approved by a person before it appears. Weddings, parties, conferences and funerals.",
    switchTo: "abroad",
  },
  abroad: {
    title: ["Planning an event in Ghana from the ", "UK or US", "?"],
    body: "Find vendors we've reviewed, see their work and prices in cedis, and message them on WhatsApp from wherever you are.",
    switchTo: "local",
  },
};

function AudienceToggle({ audience, onChange }) {
  const options = [
    { id: "local", label: "Planning in Ghana" },
    { id: "abroad", label: "Planning from abroad" },
  ];
  return (
    <div role="tablist" aria-label="Where are you planning from?" className="inline-flex rounded-full border border-[rgba(248,241,235,0.22)] p-1">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="tab"
          aria-selected={audience === option.id}
          onClick={() => onChange?.(option.id)}
          className={`rounded-full px-3.5 py-1.5 text-[12.5px] transition-colors ${
            audience === option.id ? "bg-cream text-ink" : "text-[rgba(248,241,235,0.75)] hover:text-cream"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export default function HomeMasthead({ audience = "local", onAudienceChange, vendorCount = 0, vendors = [], children }) {
  const copy = COPY[audience] || COPY.local;
  const showcase = useMemo(() => pickShowcase(vendors), [vendors]);
  const facts = [
    { icon: BadgeCheck, label: vendorCount ? `${vendorCount} reviewed vendors` : "Every vendor reviewed" },
    { icon: Wallet, label: "Prices in cedis" },
    { icon: MessageCircle, label: "Message on WhatsApp" },
  ];

  return (
    <section className="hero-glow relative overflow-hidden text-cream">
      <div className="mx-auto grid max-w-[1280px] items-center gap-10 px-5 pb-12 pt-10 md:px-10 md:pb-16 md:pt-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-x-14 lg:gap-y-10">
        <div className="min-w-0">
          <div className="kh-rise flex flex-wrap items-center gap-3">
            <AudienceToggle audience={audience} onChange={onAudienceChange} />
          </div>
          <h1 className="kh-rise-2 mt-7 font-serif text-[42px] font-medium leading-[1.02] tracking-[-0.01em] md:text-[68px]">
            {copy.title[0]}
            <em className="font-serif italic text-gold-dark">{copy.title[1]}</em>
            {copy.title[2]}
          </h1>
          <p className="kh-rise-2 mt-5 max-w-[540px] text-[15.5px] font-light leading-[1.65] text-[rgba(248,241,235,0.78)] md:text-[17px]">
            {copy.body}
          </p>

        </div>

        {/* Real vendors' work, each tile linking to its vendor */}
        {showcase.length === 4 ? (
          <div className="kh-rise-2 relative hidden h-[420px] lg:block">
            <p className="absolute -top-8 left-0 text-[11px] font-medium uppercase tracking-[0.2em] text-[rgba(248,241,235,0.55)]">
              Work from Khareus vendors
            </p>
            <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-4">
              {showcase.map((vendor, index) => (
                <Link
                  key={vendor.id}
                  to={getVendorUrl(vendor)}
                  className={`group relative overflow-hidden bg-[#1A1511] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark ${index % 2 === 1 ? "translate-y-8" : ""}`}
                >
                  <img
                    src={showcaseImage(vendor)}
                    alt={`Work by ${vendor.business_name}`}
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[rgba(42,35,29,0.85)] via-transparent to-transparent" />
                  <span className="absolute inset-x-3 bottom-3">
                    <span className="block truncate font-serif text-[20px] italic leading-tight text-cream">{vendor.business_name}</span>
                    <span className="block truncate text-[11.5px] font-light text-[rgba(248,241,235,0.75)]">{formatVendorLocationsShort(vendor)}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        ) : (
          <div className="hidden lg:block" />
        )}

        {/* Mobile: a swipeable strip of the same vendors */}
        {showcase.length > 0 && (
          <div className="order-last -mx-5 flex gap-3 overflow-x-auto px-5 lg:hidden">
            {showcase.map((vendor) => (
              <Link key={vendor.id} to={getVendorUrl(vendor)} className="relative h-32 w-32 shrink-0 overflow-hidden bg-[#1A1511]">
                <img src={showcaseImage(vendor)} alt={`Work by ${vendor.business_name}`} className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[rgba(42,35,29,0.85)] to-transparent" />
                <span className="absolute inset-x-2 bottom-2 truncate font-serif text-[14px] italic text-cream">{vendor.business_name}</span>
              </Link>
            ))}
          </div>
        )}
        {/* Search runs the full width so the query box has room */}
        <div className="lg:col-span-2 lg:mt-6">
            {/* Search sits on a cream sheet so it reads as the main action */}
            <div className="kh-rise-3 bg-cream p-2.5 text-ink shadow-[0_24px_60px_-24px_rgba(0,0,0,0.6)] dark:bg-[#2A231D]">
              {children}
            </div>

            <ul className="kh-rise-3 mt-5 flex flex-wrap gap-x-6 gap-y-2">
              {facts.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-2 text-[13px] text-[rgba(248,241,235,0.8)]">
                  <Icon className="h-4 w-4 text-gold-dark" strokeWidth={1.6} />
                  {label}
                </li>
              ))}
            </ul>
        </div>
      </div>
      <div className="kente-band" />
    </section>
  );
}
