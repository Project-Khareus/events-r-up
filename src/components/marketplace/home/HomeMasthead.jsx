import { BadgeCheck, MessageCircle, Wallet } from "lucide-react";
// Illustrative occasion images for the hero collage.
const OCCASIONS = [
  { eventType: "weddings", label: "Weddings", image: "https://media.base44.com/images/public/69224d81efa2f499554b5019/290b267c3_generated_image.png" },
  { eventType: "parties", label: "Parties", image: "https://media.base44.com/images/public/69224d81efa2f499554b5019/71aed7123_generated_image.png" },
  { eventType: "conference", label: "Conferences", image: "https://media.base44.com/images/public/69224d81efa2f499554b5019/376180ff6_generated_image.png" },
  { eventType: "funeral", label: "Funerals", image: "https://media.base44.com/images/public/69224d81efa2f499554b5019/e21bc3fc3_generated_image.png" },
];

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

export default function HomeMasthead({ audience = "local", onAudienceChange, vendorCount = 0, children }) {
  const copy = COPY[audience] || COPY.local;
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

        {/* Occasion collage */}
        <div aria-hidden="true" className="kh-rise-2 relative hidden h-[420px] lg:block">
          <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-4">
            {OCCASIONS.map((occasion, index) => (
              <div
                key={occasion.eventType}
                className={`relative overflow-hidden ${index % 2 === 1 ? "translate-y-8" : "-translate-y-4"}`}
              >
                <img src={occasion.image} alt="" className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[rgba(42,35,29,0.7)] via-transparent to-transparent" />
                <span className="absolute bottom-3 left-3 font-serif text-[22px] italic text-cream">{occasion.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Mobile: a single strip of occasions */}
        <div aria-hidden="true" className="order-last -mx-5 flex gap-3 overflow-x-auto px-5 lg:hidden">
          {OCCASIONS.map((occasion) => (
            <div key={occasion.eventType} className="relative h-28 w-28 shrink-0 overflow-hidden">
              <img src={occasion.image} alt="" className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[rgba(42,35,29,0.75)] to-transparent" />
              <span className="absolute bottom-2 left-2 font-serif text-[15px] italic text-cream">{occasion.label}</span>
            </div>
          ))}
        </div>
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
              <li>
                <a href="#take-part" className="flex items-center gap-1.5 text-[13px] text-gold-dark underline decoration-[rgba(201,160,85,0.4)] underline-offset-4 hover:decoration-gold-dark">
                  Hosting an event or running a business? Join free →
                </a>
              </li>
            </ul>
        </div>
      </div>
      <div className="kente-band" />
    </section>
  );
}
