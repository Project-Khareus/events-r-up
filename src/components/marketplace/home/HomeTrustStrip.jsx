import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

// One honest statement about how vendors get onto Khareus, with live numbers
// from the approved listings.
export default function HomeTrustStrip({ audience = "local", vendors = [], capped = false }) {
  const approved = vendors.length;
  const monthAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const recent = vendors.filter((v) => v.created_date && new Date(v.created_date).getTime() >= monthAgo).length;
  const towns = new Set(
    vendors.map((v) => String(v.location || "").split(",")[0].trim().toLowerCase()).filter(Boolean),
  ).size;

  const stats = [
    approved > 0 && { value: `${approved}${capped ? "+" : ""}`, label: "vendors approved so far" },
    recent > 0 && { value: String(recent), label: "joined in the last 30 days" },
    towns > 1 && { value: String(towns), label: "towns and cities covered" },
  ].filter(Boolean);

  return (
    <section className="hero-glow text-cream">
      <div className="kente-band kente-band-thin" />
      <div className="grid gap-10 px-5 py-14 md:px-10 md:py-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-end">
        <div>
          <p className="text-[11.5px] font-medium uppercase tracking-[0.22em] text-gold-dark">Why trust Khareus</p>
          <p className="mt-3 font-serif text-[32px] font-medium leading-[1.1] md:text-[46px]">
            Someone on our team reads every listing before it goes live. <em className="italic text-gold-dark">Not everyone gets in.</em>
          </p>
          <p className="mt-5 max-w-[520px] text-[15px] font-light leading-relaxed text-[rgba(248,241,235,0.75)]">
            {audience === "abroad"
              ? "You can message any of them on WhatsApp from wherever you are."
              : "Prices are in cedis, and every vendor lists the towns they work in."}
          </p>
          <Link
            to="/VendorSignup"
            className="mt-7 inline-flex items-center gap-2 bg-gold px-5 py-3 text-[14px] font-medium text-ink transition-colors hover:bg-gold-dark"
          >
            List your business <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {stats.length > 0 && (
          <dl className="grid grid-cols-3 gap-4 border-t border-[rgba(248,241,235,0.2)] pt-6">
            {stats.map((stat) => (
              <div key={stat.label}>
                <dt className="sr-only">{stat.label}</dt>
                <dd className="font-serif text-[48px] font-medium leading-none text-gold-dark md:text-[64px]">{stat.value}</dd>
                <dd className="mt-2 text-[12.5px] font-light leading-snug text-[rgba(248,241,235,0.7)]">{stat.label}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
}
