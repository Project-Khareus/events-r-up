import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarPlus, Store } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { createPageUrl } from "../../../utils";

// Two ways to take part: host an event, or list a business. Always visible on the
// homepage (never a pop-up), and it adapts once we know who is signed in.
export default function HomeTakePart() {
  const { data: user } = useQuery({
    queryKey: ["currentUser"],
    queryFn: async () => {
      const authenticated = await base44.auth.isAuthenticated();
      if (!authenticated) return null;
      return base44.auth.me();
    },
    staleTime: 600000,
  });

  const { data: myVendors = [] } = useQuery({
    queryKey: ["my-vendor-listings", user?.id],
    queryFn: () => base44.entities.Vendor.filter({ user_id: user.id }, "-created_date", 5),
    enabled: Boolean(user?.id),
    staleTime: 300000,
  });

  const { data: myEvents = [] } = useQuery({
    queryKey: ["my-events", user?.id],
    queryFn: () => base44.entities.EventListing.filter({ created_by_id: user.id }, "-created_date", 5),
    enabled: Boolean(user?.id),
    staleTime: 300000,
  });

  const hasListing = myVendors.length > 0;
  const hasEvents = myEvents.length > 0;
  const myEventsUrl = user ? `${createPageUrl("UserProfile")}?userId=${user.id}` : null;

  return (
    <section id="take-part" className="scroll-mt-24 px-5 pb-14 md:px-10 md:pb-20">
      <p className="text-[11.5px] font-medium uppercase tracking-[0.22em] text-gold-text dark:text-gold-dark">Take part</p>
      <h2 className="mt-2 font-serif text-[34px] font-medium leading-[1.05] text-ink dark:text-[#F1E8E0] md:text-[48px]">
        Two ways to be <em className="italic text-gold-text dark:text-gold-dark">on Khareus</em>
      </h2>

      <div className="mt-8 grid gap-4 md:mt-10 md:grid-cols-2 md:gap-5">
        {/* Host an event */}
        <div className="hero-glow relative flex flex-col overflow-hidden p-6 text-cream md:p-9">
          <CalendarPlus className="h-7 w-7 text-gold-dark" strokeWidth={1.4} />
          <p className="mt-5 text-[11.5px] font-medium uppercase tracking-[0.2em] text-gold-dark">Free to list</p>
          <h3 className="mt-2 font-serif text-[30px] font-medium leading-[1.05] md:text-[38px]">
            {hasEvents ? "Hosting something else?" : "Hosting an event?"}
          </h3>
          <p className="mt-3 max-w-[440px] text-[14.5px] font-light leading-relaxed text-[rgba(248,241,235,0.78)] md:text-[15.5px]">
            Launches, church programmes, concerts, conferences, open days. Put it on Public Events so people across
            Ghana and the diaspora can find it.
          </p>
          <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 pt-7">
            <Link
              to={createPageUrl("CreateEvent")}
              className="inline-flex items-center gap-2 bg-gold px-5 py-3 text-[14px] font-medium text-ink transition-colors hover:bg-gold-dark"
            >
              {hasEvents ? "Add another event" : "List your event"} <ArrowRight className="h-4 w-4" />
            </Link>
            {hasEvents ? (
              <Link to={myEventsUrl} className="text-[13.5px] text-cream underline decoration-[rgba(248,241,235,0.4)] underline-offset-4 hover:decoration-cream">
                See my events
              </Link>
            ) : (
              <Link to={createPageUrl("PublicEvents")} className="text-[13.5px] text-cream underline decoration-[rgba(248,241,235,0.4)] underline-offset-4 hover:decoration-cream">
                Browse public events
              </Link>
            )}
          </div>
        </div>

        {/* List a business */}
        <div className="relative flex flex-col overflow-hidden border border-[rgba(59,50,43,0.18)] bg-linen p-6 dark:border-[rgba(241,232,224,0.16)] dark:bg-[#2A231D] md:p-9">
          <div className="kente-band kente-band-thin absolute inset-x-0 top-0" />
          <Store className="h-7 w-7 text-gold" strokeWidth={1.4} />
          <p className="mt-5 text-[11.5px] font-medium uppercase tracking-[0.2em] text-gold-text dark:text-gold-dark">
            {hasListing ? "Your business" : "Free to list"}
          </p>
          <h3 className="mt-2 font-serif text-[30px] font-medium leading-[1.05] text-ink dark:text-[#F1E8E0] md:text-[38px]">
            {hasListing ? "Keep your listing fresh" : "Run an events business?"}
          </h3>
          <p className="mt-3 max-w-[440px] text-[14.5px] font-light leading-relaxed text-[rgba(59,50,43,0.75)] dark:text-[rgba(241,232,224,0.72)] md:text-[15.5px]">
            {hasListing
              ? "New photos, prices and services help families choose you. Update your listing any time."
              : "Caterers, decorators, photographers, MCs, ushers and more. Get in front of families planning from Ghana, the UK and the US."}
          </p>
          <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 pt-7">
            <Link
              to={createPageUrl(hasListing ? "ManageListing" : "VendorSignup")}
              className="inline-flex items-center gap-2 bg-ink px-5 py-3 text-[14px] font-medium text-cream transition-colors hover:bg-ink-deep dark:bg-[#F1E8E0] dark:text-ink"
            >
              {hasListing ? "Manage your listing" : "List your business"} <ArrowRight className="h-4 w-4" />
            </Link>
            {!hasListing && (
              <span className="text-[13px] text-[rgba(59,50,43,0.62)] dark:text-[rgba(241,232,224,0.6)]">Every listing is reviewed before it goes live</span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
