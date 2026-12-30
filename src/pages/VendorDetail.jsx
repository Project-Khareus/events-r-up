import React from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import VendorInfoCard, { VendorFacts } from "@/components/vendor/VendorInfoCard";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  ArrowLeft, 
  Star, 
  CheckCircle2, 
  ChevronRight,
  Images
} from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "../utils";
import ReviewForm from "../components/reviews/ReviewForm";
import ReviewsList from "../components/reviews/ReviewsList";
import PhotoGrid from "../components/vendor/PhotoGrid";
import RelatedVendors from "../components/vendor/RelatedVendors";
import MetaTags from "../components/shared/MetaTags";
import MobileHeader from "../components/layout/MobileHeader";
import { capitalizeHtmlSentences } from "@/components/utils/capitalizeHtml";
import { sanitizeHtml } from "@/lib/sanitizeHtml";
import { useParams, useNavigate } from "react-router-dom";
import { parseVendorSlug, getVendorUrl, getVendorNameFromSlug, normalizeVendorName } from "../utils/vendorUrl";
import "@/components/vendor/vendorDetailDark.css";

const CATEGORY_LABELS = {
  event_planner: "Event Planner",
  venue: "Venue",
  catering: "Catering",
  photography: "Photography",
  videography: "Videography",
  dj_music: "DJ & Music",
  florist: "Florist",
  decorator: "Decorator",
  planning: "Event Planning",
  lighting: "Lighting",
  entertainment: "Entertainment",
  transportation: "Transportation",
  rentals: "Rentals",
  bakery: "Bakery & Desserts",
  bridal_fashion: "Fashion & Accessories",
  beauty_personal_care: "Beauty & Personal Care",
  decor_logistics: "Décor", logistics: "Logistics",
  event_grounds: "Event Venues",
  photography_videography: "Photo & Video",
  design_creatives: "Design",
  jewellery: "Jewellery",
  honeymoon_packages: "Honeymoon",
  music_karaoke_mc: "Music & MC",
  car_rentals: "Car Rentals",
  social_media_support: "Social Media",
  ushers: "Ushers",
  dance_tutorials: "Dance Tutorials",
  rent_a_team: "Rent-a-Team",
  conference_facilities: "Conference Facilities",
  rapporteur_services: "Rapporteur",
  caskets: "Caskets",
  catering_drinks: "Catering & Drinks",
  wreaths: "Wreaths",
  others: "Others"
};

export default function VendorDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  // Support both /vendor/:slug and legacy ?id= URLs
  const vendorIdFromQuery = urlParams.get("id");
  const isAdminPreview = urlParams.get("preview") === "admin";
  const shortIdFromSlug = slug ? parseVendorSlug(slug) : null;
  const [showAllCategories, setShowAllCategories] = React.useState(false);

  const { data: vendor, isLoading } = useQuery({
    queryKey: ['vendor', vendorIdFromQuery || shortIdFromSlug],
    queryFn: async () => {
      // Direct ID lookup (preferred — from ?id= param)
      if (vendorIdFromQuery) {
        const results = await base44.entities.Vendor.filter({ id: vendorIdFromQuery });
        if (results[0]) return results[0];
      }

      // Reliable fallback: fetch vendors and match by full ID or slug suffix
      const allVendors = await base44.entities.Vendor.list('-created_date', 1000);
      if (vendorIdFromQuery) {
        const directMatch = allVendors.find(v => v.id === vendorIdFromQuery);
        if (directMatch) return directMatch;
      }
      if (shortIdFromSlug) {
        const slugMatch = allVendors.find(v => v.id.endsWith(shortIdFromSlug));
        if (slugMatch) return slugMatch;
      }

      const slugName = getVendorNameFromSlug(slug);
      if (slugName) {
        return allVendors.find((v) => {
          const vendorName = normalizeVendorName(v.business_name);
          return vendorName === slugName || vendorName.startsWith(`${slugName}-`);
        }) ?? null;
      }

      return null;
    },
    enabled: !!(vendorIdFromQuery || shortIdFromSlug),
    retry: 3,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
    staleTime: 300000,
  });

  // Redirect legacy ?id= URLs (used in emails and promo banners) to clean slug URLs.
  // This must go through the router: changing the address behind its back left
  // the page with neither an id nor a slug, so it showed "Vendor not found".
  React.useEffect(() => {
    if (vendor && vendorIdFromQuery && !slug) {
      const cleanUrl = getVendorUrl(vendor);
      // Hand the loaded vendor to the slug page so it doesn't load again
      queryClient.setQueryData(['vendor', parseVendorSlug(cleanUrl.split('/').pop())], vendor);
      const rest = new URLSearchParams(window.location.search);
      rest.delete('id');
      const query = rest.toString();
      navigate(`${cleanUrl}${query ? `?${query}` : ''}${window.location.hash}`, { replace: true });
    }
  }, [vendor, vendorIdFromQuery, slug, navigate, queryClient]);

  const { data: currentUser, isLoading: isLoadingUser } = useQuery({
    queryKey: ['currentUser'],
    queryFn: async () => {
      const authenticated = await base44.auth.isAuthenticated();
      if (!authenticated) return null;
      return base44.auth.me();
    },
    staleTime: 600000,
  });

  // Only fetch reviews after vendor loads to avoid rate limits
  const vendorId = vendor?.id;

  const { data: reviews = [] } = useQuery({
    queryKey: ['reviews', vendorId],
    queryFn: () => base44.entities.Review.filter({ vendor_id: vendorId }, '-created_date', 50),
    enabled: !!vendor,
    staleTime: 300000,
  });

  // Jump to top when a different vendor is opened (e.g. from Related Vendors)
  React.useEffect(() => {
    if (vendor) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [vendor?.id]);

  // Track signed-in profile views after vendor loads (non-critical, delayed)
  React.useEffect(() => {
    if (!currentUser?.id || !vendor?.id || vendor.status !== 'approved') return;
    const timer = setTimeout(() => {
      base44.functions.invoke('trackProfileView', { vendorId: vendor.id }).catch(() => {});
    }, 2000);
    return () => clearTimeout(timer);
  }, [currentUser?.id, vendor?.id, vendor?.status]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white dark:bg-slate-900">
        <div className="max-w-[1200px] mx-auto px-6 py-8">
          <Skeleton className="h-6 w-64 mb-8" />
          <div className="grid lg:grid-cols-12 gap-8">
             <div className="lg:col-span-7">
               <Skeleton className="h-[500px] w-full rounded-3xl" />
             </div>
             <div className="lg:col-span-5 space-y-4">
               <Skeleton className="h-12 w-3/4" />
               <Skeleton className="h-6 w-1/2" />
               <Skeleton className="h-20 w-full" />
               <Skeleton className="h-12 w-full" />
             </div>
          </div>
        </div>
      </div>
    );
  }

  // Block access to non-approved vendors unless the user is the owner or an admin
  const isOwnerOrAdmin = currentUser && (
    vendor?.user_id === currentUser.id || currentUser.role === 'admin'
  );

  // Wait for user check before showing "not found" for non-approved vendors
  if (!vendor) {
    return (
      <div className="min-h-screen bg-white dark:bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-4">Vendor not found</h2>
          <Link to={createPageUrl("VendorMarketplace")}>
            <Button variant="outline" className="rounded-xl">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Marketplace
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (vendor.status && vendor.status !== 'approved') {
    if (isLoadingUser) {
      return (
        <div className="min-h-screen bg-white dark:bg-slate-900 flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
        </div>
      );
    }
    if (!isOwnerOrAdmin && !isAdminPreview) {
      return (
        <div className="min-h-screen bg-white dark:bg-slate-900 flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-4">Vendor not found</h2>
            <Link to={createPageUrl("VendorMarketplace")}>
              <Button variant="outline" className="rounded-xl">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Marketplace
              </Button>
            </Link>
          </div>
        </div>
      );
    }
  }

  const allImages = [vendor.image_url, ...(vendor.gallery_images || [])].filter(Boolean);
  const allVideos = vendor.gallery_videos || [];
  const averageRating = reviews.length > 0
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
    : (vendor.rating || 0);
    
  const reviewCount = reviews.length;
  
  const coverImage = allImages[0];
  const photoCount = allImages.length + allVideos.length;
  const primaryCategory = Array.isArray(vendor.category) ? vendor.category[0] : vendor.category;
  const sectionTitle = "font-serif text-[32px] font-medium leading-none text-ink dark:text-[#F1E8E0] md:text-[40px]";
  const eyebrow = "text-[11.5px] font-medium uppercase tracking-[0.2em] text-gold-text dark:text-gold-dark";

  return (
    <div className="min-h-screen bg-cream pb-[82px] text-ink dark:bg-[#211B16] dark:text-[#F1E8E0] md:pb-0">
      <MetaTags
        title={vendor.business_name}
        description={vendor.description || `${vendor.business_name} - Professional ${CATEGORY_LABELS[vendor.category] || vendor.category} services for your special events.`}
        image={vendor.image_url || vendor.logo_url}
        url={window.location.href}
        type="business.business"
      />
      <MobileHeader title={vendor.business_name} />

      {/* Header: the vendor's best photo beside who they are and how to reach them */}
      <section className="hero-glow text-cream">
        <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-5 md:px-10 md:pb-14 md:pt-7">
          <nav className="mb-6 hidden items-center gap-2 text-[12.5px] text-[rgba(248,241,235,0.6)] md:flex">
            <Link to={createPageUrl("VendorMarketplace")} className="shrink-0 transition-colors hover:text-cream">Home</Link>
            <ChevronRight className="h-3 w-3 shrink-0" />
            <Link to={createPageUrl(`VendorMarketplace?category=${primaryCategory}`)} className="truncate transition-colors hover:text-cream">
              {CATEGORY_LABELS[primaryCategory] || primaryCategory}
            </Link>
            <ChevronRight className="h-3 w-3 shrink-0" />
            <span className="max-w-[260px] truncate text-cream">{vendor.business_name}</span>
          </nav>

          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14">
            <figure className="kh-rise relative aspect-[4/3] overflow-hidden bg-[#1A1511]">
              {coverImage ? (
                <>
                  {/* Blurred copy fills the frame when the photo is a logo or a different shape */}
                  <img src={coverImage} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />
                  <img src={coverImage} alt={vendor.business_name} className="relative h-full w-full object-contain" />
                </>
              ) : (
                <div className="flex h-full items-center justify-center font-serif text-[120px] italic text-[rgba(248,241,235,0.2)]">
                  {vendor.business_name?.[0]}
                </div>
              )}
              {photoCount > 1 && (
                <a href="#photos" className="absolute bottom-3 right-3 inline-flex items-center gap-2 bg-cream px-3.5 py-2 text-[13px] font-medium text-ink shadow-lg transition-colors hover:bg-white">
                  <Images className="h-4 w-4" />
                  See all {photoCount} photos
                </a>
              )}
            </figure>

            <div className="kh-rise-2 min-w-0">
              <VendorInfoCard
                vendor={vendor}
                averageRating={averageRating}
                reviewCount={reviewCount}
                categoryLabels={CATEGORY_LABELS}
                showAllCategories={showAllCategories}
                setShowAllCategories={setShowAllCategories}
              />
            </div>
          </div>
        </div>
        <div className="kente-band kente-band-thin" />
      </section>

      <div className="mx-auto grid max-w-[1280px] gap-12 px-5 py-12 md:px-10 md:py-16 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-16">
        <div className="min-w-0 space-y-14 md:space-y-16">
          {/* About */}
          <section>
            <p className={eyebrow}>About</p>
            <h2 className={`${sectionTitle} mt-2`}>
              Meet <em className="italic text-gold-text dark:text-gold-dark">{vendor.business_name}</em>
            </h2>
            <style>{`
              .vendor-description, .vendor-description * { color: inherit !important; background: transparent !important; }
              .vendor-description b, .vendor-description strong { font-weight: inherit !important; }
            `}</style>
            <div
              className="vendor-description prose mt-6 max-w-none text-[16px] font-light leading-[1.8] text-[rgba(59,50,43,0.85)] dark:text-[rgba(241,232,224,0.82)]"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(capitalizeHtmlSentences(vendor.description)) || "<p>No description provided yet.</p>" }}
            />
          </section>

          {/* Services */}
          {vendor.services && vendor.services.length > 0 && (
            <section>
              <p className={eyebrow}>What they offer</p>
              <h2 className={`${sectionTitle} mt-2`}>Services</h2>
              <ul className="mt-6 grid gap-x-8 sm:grid-cols-2">
                {vendor.services.map((service, index) => (
                  <li key={index} className="flex items-center gap-3 border-b border-[rgba(59,50,43,0.14)] py-3.5 dark:border-[rgba(241,232,224,0.16)]">
                    <CheckCircle2 className="h-[18px] w-[18px] shrink-0 text-gold" strokeWidth={1.6} />
                    <span className="text-[15px]">{service}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Photos */}
          {photoCount > 0 && (
            <section id="photos" className="scroll-mt-24">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className={eyebrow}>Their work</p>
                  <h2 className={`${sectionTitle} mt-2`}>Photos</h2>
                </div>
                <span className="text-[13px] font-light text-[rgba(59,50,43,0.6)] dark:text-[rgba(241,232,224,0.6)]">{photoCount} {photoCount === 1 ? "item" : "items"}</span>
              </div>
              <div className="mt-6">
                <PhotoGrid images={allImages} videos={allVideos} businessName={vendor.business_name} />
              </div>
            </section>
          )}

          {/* Reviews */}
          <section id="reviews" className="scroll-mt-24">
            <p className={eyebrow}>What clients say</p>
            <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
              <h2 className={sectionTitle}>Reviews</h2>
              {reviewCount > 0 && (
                <span className="flex items-center gap-2 text-[14px]">
                  <Star className="h-4 w-4 fill-[#A97E2E] text-[#A97E2E]" />
                  <span className="font-medium">{averageRating.toFixed(1)}</span>
                  <span className="font-light opacity-60">from {reviewCount} {reviewCount === 1 ? "review" : "reviews"}</span>
                </span>
              )}
            </div>
            {reviewCount === 0 && (
              <p className="mt-4 max-w-[560px] text-[15px] font-light leading-relaxed text-[rgba(59,50,43,0.75)] dark:text-[rgba(241,232,224,0.72)]">
                No reviews yet. If you've worked with {vendor.business_name}, your review helps the next family planning their event.
              </p>
            )}
            <div className="mt-6 space-y-6">
              <ReviewForm vendorId={vendor.id} vendorName={vendor.business_name} />
              {reviewCount > 0 && <ReviewsList vendorId={vendor.id} />}
            </div>
          </section>
        </div>

        <div>
          <div className="lg:sticky lg:top-24">
            <VendorFacts vendor={vendor} />
          </div>
        </div>
      </div>

      {/* More like this */}
      <section className="border-t border-[rgba(59,50,43,0.14)] dark:border-[rgba(241,232,224,0.16)]">
        <div className="mx-auto max-w-[1280px] px-5 py-12 md:px-10 md:py-16">
          <p className={eyebrow}>Keep exploring</p>
          <h2 className={`${sectionTitle} mt-2`}>
            You might <em className="italic text-gold-text dark:text-gold-dark">also like</em>
          </h2>
          <RelatedVendors currentVendorId={vendor.id} category={vendor.category} eventType={vendor.event_type} />
        </div>
      </section>
    </div>
  );
}