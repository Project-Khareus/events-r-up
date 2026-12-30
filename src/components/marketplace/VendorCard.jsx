import React from "react";
import { MapPin, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { getVendorUrl } from "../../utils/vendorUrl";
import VendorFavoriteButton from "../vendor/VendorFavoriteButton";
import { formatPrice, getCurrencyByCode } from "@/components/utils/currency";
import { getVendorLocations, formatVendorLocationsShort } from "@/components/utils/vendorLocations";

const CATEGORY_LABELS = {
  event_planner: "Event Planner",
  bridal_fashion: "Bridal Fashion",
  beauty_personal_care: "Beauty",
  decor_logistics: "Décor", logistics: "Logistics",
  event_grounds: "Event Grounds",
  photography_videography: "Photo & Video",
  design_creatives: "Design",
  catering: "Catering",
  jewellery: "Jewellery",
  honeymoon_packages: "Honeymoon",
  music_karaoke_mc: "Music & MC",
  car_rentals: "Car Rentals",
  social_media_support: "Social Media",
  ushers: "Ushers",
  dance_tutorials: "Dance",
  rent_a_team: "Rent-a-Team",
  conference_facilities: "Conference",
  rapporteur_services: "Rapporteur",
  caskets: "Caskets",
  catering_drinks: "Catering & Drinks",
  wreaths: "Wreaths",
  gifts: "Gifts",
  babies_baby_showers: "Babies & Baby Showers",
  others: "Others"
};

// `images` (optional) limits which photos the card may show, e.g. only funeral-safe ones.
export default function VendorCard({ vendor, reviews = [], size = "auto", showCategory = true, images }) {
  const [imageError, setImageError] = React.useState(false);
  const currency = vendor ? getCurrencyByCode(vendor.price_currency) : null;

  const displayImage = React.useMemo(() => {
    const allImages = (images?.length ? images : [vendor?.image_url, ...(vendor?.gallery_images || [])]).filter(Boolean);
    if (allImages.length === 0) return null;
    return allImages[Math.floor(Math.random() * allImages.length)];
  }, [vendor?.id, images?.join("|")]);

  const averageRating = reviews.length > 0
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
    : vendor?.rating;

  const categories = Array.isArray(vendor?.category) ? vendor.category : (vendor?.category ? [vendor.category] : []);

  if (!vendor) return null;

  const imageCount = [vendor.image_url, ...(vendor.gallery_images || [])].filter(Boolean).length;
  const hasRating = Boolean(averageRating) && (reviews.length > 0 || vendor.rating);

  return (
    <div className="relative block h-full">
      <Link
        to={getVendorUrl(vendor)}
        className="group block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A97E2E] focus-visible:ring-offset-2 focus-visible:ring-offset-cream"
      >
        <div className="relative aspect-[4/5] overflow-hidden bg-[#EFE4D8] dark:bg-[#211B16]">
          {displayImage && !imageError ? (
            <img
              src={displayImage}
              alt={vendor.business_name}
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
              onError={() => setImageError(true)}
              loading="lazy"
              width="400"
              height="500"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#EFE4D8] dark:bg-[#211B16]">
              <span className="font-serif text-6xl italic text-[rgba(59,50,43,0.25)] dark:text-[rgba(241,232,224,0.25)]">
                {vendor.business_name?.[0]?.toUpperCase()}
              </span>
            </div>
          )}

          {/* Soft shade so the chips stay legible on bright photos */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[rgba(42,35,29,0.55)] to-transparent opacity-80 transition-opacity duration-500 group-hover:opacity-100" />

          {showCategory && categories.length > 0 && (
            <span className="absolute left-2.5 top-2.5 bg-cream/95 px-2 py-1 text-[10.5px] font-medium uppercase tracking-[0.08em] text-ink dark:bg-[#2A231D]/95 dark:text-[#F1E8E0]">
              {CATEGORY_LABELS[categories[0]] || categories[0]}
            </span>
          )}

          <div className="absolute inset-x-2.5 bottom-2.5 flex items-end justify-between gap-2">
            {hasRating ? (
              <span className="inline-flex items-center gap-1 bg-cream/95 px-2 py-1 text-[11.5px] font-medium text-ink dark:bg-[#2A231D]/95 dark:text-[#F1E8E0]">
                <Star className="h-3 w-3 fill-[#A97E2E] text-[#A97E2E]" />
                {averageRating.toFixed(1)}
                {reviews.length > 0 && <span className="font-light opacity-60">({reviews.length})</span>}
              </span>
            ) : (
              <span />
            )}
            {imageCount > 1 && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-cream drop-shadow">
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {imageCount}
              </span>
            )}
          </div>
        </div>

        <div className="pt-3">
          <h3 className="line-clamp-1 font-serif text-[21px] font-medium leading-tight text-ink decoration-[#A97E2E] decoration-1 underline-offset-4 group-hover:underline dark:text-[#F1E8E0]">
            {vendor.business_name}
          </h3>
          <div className="mt-1 flex items-center justify-between gap-3">
            {getVendorLocations(vendor).length > 0 ? (
              <span className="flex min-w-0 items-center gap-1 text-[12.5px] font-light text-[rgba(59,50,43,0.65)] dark:text-[rgba(241,232,224,0.66)]">
                <MapPin className="h-3 w-3 shrink-0" />
                <span className="truncate">{formatVendorLocationsShort(vendor)}</span>
              </span>
            ) : (
              <span />
            )}
            {vendor.starting_price && currency && (
              <span className="shrink-0 text-[13.5px] font-medium tabular-nums text-ink dark:text-[#F1E8E0]">
                <span className="mr-1 text-[11px] font-light text-[rgba(59,50,43,0.6)] dark:text-[rgba(241,232,224,0.6)]">from</span>
                {formatPrice(vendor.starting_price, currency)}
              </span>
            )}
          </div>
        </div>
      </Link>
      <div className="absolute right-2.5 top-2.5 z-10">
        <VendorFavoriteButton vendorId={vendor.id} size="icon" className="h-8 w-8 rounded-full border-0 bg-cream/90 hover:bg-cream" />
      </div>
    </div>
  );
}
