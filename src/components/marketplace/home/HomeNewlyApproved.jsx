import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { createPageUrl } from "../../../utils";
import VendorCard from "../VendorCard";
import { fitsOccasion } from "@/lib/occasionFit";
import { funeralSafeImages } from "@/lib/funeralPhotos";

const EVENT_SECTIONS = [
  { key: "weddings", label: "Weddings" },
  { key: "parties", label: "Parties" },
  { key: "conference", label: "Conferences" },
  { key: "funeral", label: "Funerals" },
];

const formatMilestone = (count) => {
  if (count < 50) return String(count);
  return `${Math.floor(count / 50) * 50}+`;
};

export default function HomeNewlyApproved({ vendors = [], allReviews = [], location, totalCount }) {
  if (!vendors.length) return null;

  // Each vendor appears in exactly ONE section so nothing repeats, and only in a
  // section its photos suit (see fitsOccasion): a wedding planner who also ticked
  // Funerals is shown under Weddings or Parties, never under Funerals. Within the
  // sections that suit them, vendors go where there are fewest so far.
  const groups = EVENT_SECTIONS.map((section) => ({ ...section, count: 0, assigned: [] }));
  const groupByKey = Object.fromEntries(groups.map((g) => [g.key, g]));
  const matchCount = Object.fromEntries(EVENT_SECTIONS.map((s) => [s.key, 0]));

  vendors.forEach((v) => {
    const events = v.event_type
      ? Array.isArray(v.event_type) ? v.event_type : [v.event_type]
      : [];
    const ticked = EVENT_SECTIONS.filter((s) => events.includes(s.key));
    ticked.forEach((s) => { matchCount[s.key] += 1; });
    // Funerals also needs at least one photo checked as neutral (no wedding or party
    // photos); the card then only shows those photos.
    const matching = ticked.filter((s) =>
      fitsOccasion(v, s.key) && (s.key !== "funeral" || funeralSafeImages(v).length > 0)
    );
    if (!matching.length) return;
    const target = matching.reduce((best, s) =>
      groupByKey[s.key].assigned.length < groupByKey[best.key].assigned.length ? s : best
    );
    groupByKey[target.key].assigned.push(v);
  });

  const displayGroups = groups.map((g) => ({
    ...g,
    count: matchCount[g.key],
    vendors: g.assigned.slice(0, 8),
  })).filter((g) => g.vendors.length > 0);

  if (displayGroups.length === 0) return null;

  const seeAllUrl = (key) => `${createPageUrl("VendorMarketplace")}?event=${key}`;

  return (
    <section className="space-y-14 px-5 py-12 md:space-y-20 md:px-10 md:py-16">
      {displayGroups.map((group, index) => (
        <div key={group.key}>
          <div className="mb-6 flex items-end justify-between gap-4 border-b border-[rgba(59,50,43,0.18)] pb-4 dark:border-[rgba(241,232,224,0.16)] md:mb-8">
            <div className="flex items-baseline gap-3 md:gap-4">
              <span className="font-serif text-[18px] italic text-gold-text dark:text-gold-dark md:text-[22px]">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h2 className="font-serif text-[30px] font-medium leading-none text-ink dark:text-[#F1E8E0] md:text-[44px]">
                {group.label}
                {location ? <em className="italic text-gold-text dark:text-gold-dark"> in {location}</em> : ""}
              </h2>
            </div>
            <Link
              to={seeAllUrl(group.key)}
              className="group inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-ink hover:text-gold-text dark:text-[#F1E8E0] dark:hover:text-gold-dark"
            >
              {`See all ${formatMilestone(group.count)}`}
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:gap-x-6 md:gap-y-10 lg:grid-cols-4">
            {group.vendors.map((vendor) => (
              <VendorCard
                key={vendor.id}
                vendor={vendor}
                reviews={allReviews.filter((r) => r.vendor_id === vendor.id)}
                images={group.key === "funeral" ? funeralSafeImages(vendor) : undefined}
              />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
