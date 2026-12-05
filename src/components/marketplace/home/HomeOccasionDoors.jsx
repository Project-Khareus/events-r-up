import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { createPageUrl } from "../../../utils";

export const OCCASIONS = [
  {
    eventType: "weddings",
    label: "Weddings",
    page: "Weddings",
    image: "https://base44.app/api/apps/69224d81efa2f499554b5019/files/mp/public/69224d81efa2f499554b5019/53866ca2e_IMG_4387.jpeg",
    credit: "De Gospel Visuals",
    focus: "50% 35%",
    categories: [
      { name: "Photography & Videography", id: "photography_videography" },
      { name: "Catering", id: "catering" },
      { name: "Décor & Logistics", id: "decor_logistics" },
      { name: "Event Grounds", id: "event_grounds" },
      { name: "Gifts", id: "gifts" },
    ],
  },
  {
    eventType: "parties",
    label: "Parties",
    page: "Parties",
    image: "https://base44.app/api/apps/69224d81efa2f499554b5019/files/mp/public/69224d81efa2f499554b5019/c83f9b132_IMG_0498.jpeg",
    credit: "Whispers Curates",
    focus: "45% 50%",
    categories: [
      { name: "Event Venues", id: "event_grounds" },
      { name: "Music / Karaoke", id: "music_karaoke_mc" },
      { name: "Catering", id: "catering" },
      { name: "Design & Creatives", id: "design_creatives" },
      { name: "Babies & Baby Showers", id: "babies_baby_showers" },
    ],
  },
  {
    eventType: "conference",
    label: "Conferences",
    page: "Conference",
    image: "https://base44.app/api/apps/69224d81efa2f499554b5019/files/mp/public/69224d81efa2f499554b5019/1aac44bc0_IMG_3166.jpeg",
    credit: "Whispers Curates",
    focus: "50% 50%",
    categories: [
      { name: "Conference Facilities", id: "conference_facilities" },
      { name: "Rapporteur Services", id: "rapporteur_services" },
      { name: "Catering", id: "catering" },
    ],
  },
  {
    eventType: "funeral",
    label: "Funerals",
    page: "Funeral",
    image: "https://base44.app/api/apps/69224d81efa2f499554b5019/files/mp/public/69224d81efa2f499554b5019/10b88da810240546369d67b69abbb8fc_IMG_6802.jpeg",
    credit: "Agyeiwaa Ushering Agency",
    focus: "50% 30%",
    categories: [
      { name: "Caskets", id: "caskets" },
      { name: "Catering & Drinks", id: "catering_drinks" },
      { name: "Décor & Logistics", id: "decor_logistics" },
    ],
  },
];

export default function HomeOccasionDoors({ counts = {} }) {
  return (
    <section className="px-5 py-12 md:px-10 md:py-20">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 md:mb-10">
        <div>
          <p className="text-[11.5px] font-medium uppercase tracking-[0.22em] text-gold-text dark:text-gold-dark">Start with the occasion</p>
          <h2 className="mt-2 font-serif text-[36px] font-medium leading-[1.05] text-ink dark:text-[#F1E8E0] md:text-[52px]">
            What are you <em className="italic text-gold-text dark:text-gold-dark">planning</em>?
          </h2>
        </div>
        <p className="max-w-[320px] text-[14px] font-light leading-relaxed text-[rgba(59,50,43,0.65)] dark:text-[rgba(241,232,224,0.66)]">
          Each occasion has its own shortlist of vendors, from décor and catering to MCs and ushers.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
        {OCCASIONS.map((occasion) => {
          const count = counts[occasion.eventType] || 0;
          return (
            <Link
              key={occasion.eventType}
              to={createPageUrl(occasion.page)}
              className="group relative block aspect-[3/4] overflow-hidden bg-[#2A231D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A97E2E]"
            >
              <img
                src={occasion.image}
                alt={`${occasion.label} vendors on Khareus`}
                loading="lazy"
                style={{ objectPosition: occasion.focus }}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[rgba(42,35,29,0.92)] via-[rgba(42,35,29,0.2)] to-transparent" />
              <span className="absolute right-2 top-2.5 max-w-[75%] bg-[rgba(42,35,29,0.6)] px-1.5 py-0.5 text-right text-[9.5px] font-light leading-snug text-[rgba(248,241,235,0.85)] md:right-3 md:top-3 md:text-[10px]">
                Photo · {occasion.credit}
              </span>
              <div className="absolute inset-x-0 bottom-0 p-4 md:p-6">
                <p className="font-serif text-[28px] font-medium leading-none text-cream md:text-[42px]">{occasion.label}</p>
                <p className="mt-2.5 flex items-center gap-2 text-[12.5px] font-light text-[rgba(248,241,235,0.85)] md:text-[13.5px]">
                  <span className="inline-block h-px w-5 bg-gold-dark" />
                  {count} approved {count === 1 ? "vendor" : "vendors"}
                </p>
                <span className="mt-4 hidden items-center gap-1.5 text-[13px] font-medium text-gold-dark transition-all group-hover:gap-2.5 md:inline-flex">
                  Browse {occasion.label.toLowerCase()} <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
