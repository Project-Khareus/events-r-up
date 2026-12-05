import { Award, Facebook, Globe, Instagram, Linkedin, MapPin, Music2, Shield, Star, Twitter, Flag, FileText } from "lucide-react";
import { base44 } from "@/api/base44Client";
import QuoteRequestDialog from "@/components/quotes/QuoteRequestDialog";
import { whatsappLinks, vendorWhatsAppMessage } from "@/components/utils/whatsapp";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { formatPrice, getCurrencyByCode } from "@/components/utils/currency";
import ContactBookingModal from "@/components/vendor/ContactBookingModal";
import VendorFavoriteButton from "@/components/vendor/VendorFavoriteButton";
import ShareButton from "@/components/shared/ShareButton";
import ReportDialog from "@/components/reports/ReportDialog";
import { getVendorUrl } from "@/utils/vendorUrl";
import { formatVendorLocationsFull } from "@/components/utils/vendorLocations";

const networkLinks = (vendor) => [
  vendor.website && [Globe, vendor.website.startsWith("http") ? vendor.website : `https://${vendor.website}`, "Website"],
  vendor.instagram && [Instagram, `https://instagram.com/${vendor.instagram.replace("@", "")}`, "Instagram"],
  vendor.facebook && [Facebook, vendor.facebook.startsWith("http") ? vendor.facebook : `https://facebook.com/${vendor.facebook}`, "Facebook"],
  vendor.tiktok && [Music2, `https://tiktok.com/@${vendor.tiktok.replace("@", "")}`, "TikTok"],
  vendor.twitter && [Twitter, `https://twitter.com/${vendor.twitter.replace("@", "")}`, "X"],
  vendor.linkedin && [Linkedin, vendor.linkedin.startsWith("http") ? vendor.linkedin : `https://linkedin.com/in/${vendor.linkedin}`, "LinkedIn"],
].filter(Boolean);

function WhatsAppIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.48-1.76-1.66-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.6-.92-2.2-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.88 1.21 3.08c.15.2 2.09 3.2 5.07 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.04 21.5h-.01a9.45 9.45 0 0 1-4.82-1.32l-.35-.2-3.58.94.96-3.49-.23-.36a9.43 9.43 0 0 1-1.45-5.03c0-5.22 4.25-9.47 9.48-9.47a9.4 9.4 0 0 1 6.7 2.78 9.4 9.4 0 0 1 2.77 6.7c0 5.22-4.25 9.47-9.47 9.47zm8.06-17.54A11.33 11.33 0 0 0 12.04.62C5.76.62.65 5.73.65 12.01c0 2 .52 3.96 1.52 5.69L.55 23.6l6.04-1.58a11.36 11.36 0 0 0 5.44 1.38h.01c6.28 0 11.39-5.11 11.39-11.39 0-3.04-1.18-5.9-3.33-8.05z"/>
    </svg>
  );
}

const EVENT_LABELS = { weddings: "Weddings", parties: "Parties", conference: "Conferences", funeral: "Funerals" };

/** Name, price and the ways to get in touch, set on the dark vendor header. */
export default function VendorInfoCard({ vendor, averageRating, reviewCount, categoryLabels, showAllCategories, setShowAllCategories }) {
  const waNumbers = whatsappLinks(vendor.contact_phone, vendorWhatsAppMessage(vendor, typeof window !== "undefined" ? window.location.href : ""));
  const trackWhatsApp = () => { try { base44.analytics?.track?.({ eventName: "vendor_whatsapp_click", properties: { vendor_id: vendor.id } }); } catch { /* analytics is best-effort */ } };
  const waButtonClass = "h-12 w-full inline-flex items-center justify-center gap-2 bg-[#1F7A4D] hover:bg-[#19663F] text-[15px] font-medium text-white transition-colors";
  const categories = (Array.isArray(vendor.category) ? vendor.category : [vendor.category]).filter(Boolean);
  const visibleCategories = categories.slice(0, showAllCategories ? undefined : 3);
  const places = formatVendorLocationsFull(vendor);
  const hasReviews = reviewCount > 0;

  return <div className="vendor-hero-info">
    <div className="flex flex-wrap items-center gap-1.5">
      {visibleCategories.map((category) => (
        <span key={category} className="border border-[rgba(248,241,235,0.3)] px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.1em] text-[rgba(248,241,235,0.9)]">
          {categoryLabels[category] || category}
        </span>
      ))}
      {categories.length > 3 && !showAllCategories && (
        <button type="button" onClick={() => setShowAllCategories(true)} className="px-1 text-[12px] font-medium text-gold-dark hover:underline">+{categories.length - 3} more</button>
      )}
    </div>

    <h1 className="mt-4 font-serif text-[40px] font-medium leading-[1.02] tracking-[-0.01em] text-cream md:text-[60px]">{vendor.business_name}</h1>
    {vendor.slogan && <p className="mt-2 font-serif text-[20px] italic text-gold-dark">{vendor.slogan}</p>}

    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13.5px] text-[rgba(248,241,235,0.78)]">
      {places.length > 0 && <span className="flex items-start gap-1.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" /><span>{places.join(" · ")}</span></span>}
      {hasReviews ? (
        <a href="#reviews" className="flex items-center gap-1.5 hover:text-cream">
          <span className="flex text-gold-dark">{[...Array(5)].map((_, index) => <Star key={index} className={`h-3.5 w-3.5 ${index < Math.round(averageRating) ? "fill-current" : "opacity-30"}`} />)}</span>
          <span className="font-medium text-cream">{averageRating.toFixed(1)}</span>
          <span className="underline underline-offset-2">{reviewCount} {reviewCount === 1 ? "review" : "reviews"}</span>
        </a>
      ) : (
        <span className="flex items-center gap-1.5"><Shield className="h-4 w-4 text-gold-dark" />{vendor.ghana_card_status === "verified" ? "Ghana Card verified" : "Reviewed by Khareus"}</span>
      )}
      {vendor.years_in_business ? <span className="flex items-center gap-1.5"><Award className="h-4 w-4 text-gold-dark" />{vendor.years_in_business} {Number(vendor.years_in_business) === 1 ? "year" : "years"} in business</span> : null}
    </div>

    <div className="mt-7 flex items-end justify-between gap-4 border-t border-[rgba(248,241,235,0.18)] pt-5">
      <div>
        <p className="text-[11.5px] font-medium uppercase tracking-[0.18em] text-[rgba(248,241,235,0.6)]">{vendor.starting_price ? "Starting from" : "Pricing"}</p>
        <p className="mt-1 font-serif text-[38px] font-medium leading-none text-gold-dark md:text-[46px]">
          {vendor.starting_price ? formatPrice(vendor.starting_price, getCurrencyByCode(vendor.price_currency)) : "Varies"}
        </p>
      </div>
      <div className="flex gap-2">
        <VendorFavoriteButton vendorId={vendor.id} size="icon" className="h-11 w-11 rounded-full border-[rgba(248,241,235,0.3)] bg-transparent text-cream hover:bg-[rgba(248,241,235,0.1)]" />
        <ShareButton url={`${window.location.origin}${getVendorUrl(vendor)}`} socialUrl={`${window.location.origin}/functions/shareVendor?id=${vendor.id}`} previewEverywhere title={`${vendor.business_name} on Khareus`} description={vendor.description || `Check out ${vendor.business_name} on Khareus!`} variant="outline" iconOnly className="h-11 w-11 rounded-full border-[rgba(248,241,235,0.3)] bg-transparent px-0 text-cream hover:bg-[rgba(248,241,235,0.1)] hover:text-cream" />
      </div>
    </div>

    <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
      {waNumbers.length === 1 && (
        <a href={waNumbers[0].href} target="_blank" rel="noopener noreferrer" onClick={trackWhatsApp} className={waButtonClass}>
          <WhatsAppIcon className="h-[18px] w-[18px]" />Message on WhatsApp
        </a>
      )}
      {waNumbers.length > 1 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={waButtonClass}>
              <WhatsAppIcon className="h-[18px] w-[18px]" />Message on WhatsApp
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-[220px] rounded-none">
            <DropdownMenuLabel className="text-xs font-normal text-slate-500">Choose a number</DropdownMenuLabel>
            {waNumbers.map((n) => (
              <DropdownMenuItem key={n.intl} asChild>
                <a href={n.href} target="_blank" rel="noopener noreferrer" onClick={trackWhatsApp} className="flex items-center gap-2 cursor-pointer">
                  <WhatsAppIcon className="h-4 w-4 text-[#1F7A4D]" />
                  <span className="tabular-nums">{n.display}</span>
                </a>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <ContactBookingModal vendor={vendor} trigger={<Button className={`h-12 rounded-none bg-gold text-[15px] font-medium text-ink shadow-none hover:bg-gold-dark ${waNumbers.length ? "" : "sm:col-span-2"}`}>Contact / Book now</Button>} />
      <QuoteRequestDialog
        vendor={vendor}
        trigger={<button type="button" className="inline-flex h-12 items-center justify-center gap-2 border border-[rgba(248,241,235,0.35)] text-[15px] font-medium text-cream transition-colors hover:bg-[rgba(248,241,235,0.08)] sm:col-span-2"><FileText className="h-4 w-4" />Request a quote</button>}
      />
    </div>
  </div>;
}

/** The quiet facts: trust, experience, occasions, areas, links and reporting. */
export function VendorFacts({ vendor }) {
  const socials = networkLinks(vendor);
  const events = (Array.isArray(vendor.event_type) ? vendor.event_type : [vendor.event_type]).filter(Boolean);
  const places = formatVendorLocationsFull(vendor);
  const rows = [
    {
      icon: Shield,
      title: vendor.ghana_card_status === "verified" ? "Ghana Card verified" : "Listing reviewed",
      detail: vendor.ghana_card_status === "verified" ? "Identity confirmed by Khareus" : "Read and approved by the Khareus team",
    },
    vendor.years_in_business && {
      icon: Award,
      title: `${vendor.years_in_business} ${Number(vendor.years_in_business) === 1 ? "year" : "years"} in business`,
      detail: "As stated by the vendor",
    },
    events.length > 0 && { icon: Star, title: "Works on", detail: events.map((e) => EVENT_LABELS[e] || e).join(", ") },
    places.length > 0 && { icon: MapPin, title: "Serves", detail: places.join(" · ") },
  ].filter(Boolean);

  return (
    <aside className="border-t-2 border-ink bg-linen p-5 dark:border-[#F1E8E0] dark:bg-[#2A231D] md:p-6">
      <p className="text-[11.5px] font-medium uppercase tracking-[0.2em] text-gold-text dark:text-gold-dark">Good to know</p>
      <ul className="mt-4 divide-y divide-[rgba(59,50,43,0.14)] dark:divide-[rgba(241,232,224,0.16)]">
        {rows.map(({ icon: Icon, title, detail }) => (
          <li key={title} className="flex gap-3 py-3.5">
            <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-gold" strokeWidth={1.6} />
            <span>
              <span className="block text-[14px] font-medium text-ink dark:text-[#F1E8E0]">{title}</span>
              <span className="mt-0.5 block text-[13px] font-light leading-snug text-[rgba(59,50,43,0.68)] dark:text-[rgba(241,232,224,0.68)]">{detail}</span>
            </span>
          </li>
        ))}
      </ul>
      {socials.length > 0 && (
        <div className="mt-2 border-t border-[rgba(59,50,43,0.14)] pt-4 dark:border-[rgba(241,232,224,0.16)]">
          <p className="text-[12.5px] font-medium text-ink dark:text-[#F1E8E0]">Follow their work</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {socials.map(([Icon, href, label]) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(59,50,43,0.25)] text-ink transition-colors hover:border-gold hover:bg-gold hover:text-cream dark:border-[rgba(241,232,224,0.3)] dark:text-[#F1E8E0]">
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>
      )}
      <div className="mt-5">
        <ReportDialog
          targetType="vendor"
          targetId={vendor.id}
          targetName={vendor.business_name}
          trigger={<button type="button" className="inline-flex items-center gap-1 text-[11.5px] text-[rgba(59,50,43,0.6)] underline-offset-2 hover:text-red-700 hover:underline dark:text-[#C5B9AC]"><Flag className="h-3 w-3" />Report this vendor</button>}
        />
      </div>
    </aside>
  );
}
