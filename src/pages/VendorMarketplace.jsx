import { useState, useMemo, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import PullToRefresh from "../components/shared/PullToRefresh";
import { Skeleton } from "@/components/ui/skeleton";

import SearchBar from "../components/marketplace/SearchBar";
import HomeMasthead from "../components/marketplace/home/HomeMasthead";
import useVisitorAudience from "@/hooks/useVisitorAudience";
import FilterSidebar from "../components/marketplace/FilterSidebar";
import HomeMobileFilters from "../components/marketplace/HomeMobileFilters";
import HomeOccasionDoors from "../components/marketplace/home/HomeOccasionDoors";
import HomeVendorOfTheWeek from "../components/marketplace/home/HomeVendorOfTheWeek";
import HomeNewlyApproved from "../components/marketplace/home/HomeNewlyApproved";
import HomeTrustStrip from "../components/marketplace/home/HomeTrustStrip";
import HomeHowItWorks from "../components/marketplace/home/HomeHowItWorks";
import HomeTakePart from "../components/marketplace/home/HomeTakePart";
import FilterControls from "../components/marketplace/FilterControls";
import MarketplaceContent from "../components/marketplace/MarketplaceContent";
import { rankVendors } from "@/lib/semanticSearch";
import { getLocationCity } from "@/components/utils/formatLocation";
import { getVendorLocations } from "@/components/utils/vendorLocations";

const matchesLocation = (vendorLocation, selectedLocation) => {
  const query = String(selectedLocation || "").trim();
  if (!query) return true;

  const queryCity = getLocationCity(query);
  const vendorCity = getLocationCity(vendorLocation);
  if (queryCity && vendorCity) return queryCity === vendorCity;

  return String(vendorLocation || "").toLowerCase().includes(query.toLowerCase());
};

// A vendor matches if any of the places they serve matches
const matchesVendorLocations = (vendor, selectedLocation) => {
  const list = getVendorLocations(vendor);
  if (!list.length) return matchesLocation("", selectedLocation);
  return list.some((loc) => matchesLocation(loc, selectedLocation));
};

// Hide Vendor of the Week until this many approved vendors are listed.
const VENDOR_OF_THE_WEEK_MIN_VENDORS = 200;

const CATEGORY_LABELS = {
  event_planner: "Event Planner",
  bridal_fashion: "Fashion & Accessories",
  beauty_personal_care: "Beauty & Personal Care",
  decor_logistics: "Décor", logistics: "Logistics",
  event_grounds: "Event Venues",
  photography_videography: "Photography & Videography",
  design_creatives: "Design & Creatives",
  catering: "Catering",
  jewellery: "Jewellery",
  honeymoon_packages: "Honeymoon / Destination Packages",
  music_karaoke_mc: "Music / Karaoke / MCs",
  car_rentals: "Car Rentals",
  social_media_support: "Social Media Support",
  ushers: "Ushers",
  dance_tutorials: "Couple's First Dance Tutorials",
  rent_a_team: "Rent-a-Team",
  conference_facilities: "Conference Facilities",
  rapporteur_services: "Rapporteur Services",
  caskets: "Caskets",
  catering_drinks: "Catering & Drinks",
  wreaths: "Wreaths",
  others: "Others"
};

export default function VendorMarketplace() {
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const eventParam = urlParams.get("event") || "all";
  const categoryParam = urlParams.get("category") || "all";

  const { audience, setAudience } = useVisitorAudience();
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [eventType, setEventType] = useState(eventParam);
  const [category, setCategory] = useState(categoryParam);
  const [priceRange, setPriceRange] = useState("all");
  const [vendorPage, setVendorPage] = useState(1);
  const vendorsPerPage = 32;
  const vendorsPerSection = 50; // Limit per event type section

  // Advanced filters
  const [sortBy, setSortBy] = useState("relevance");
  const [location, setLocation] = useState("");
  const [availableDate, setAvailableDate] = useState(undefined);
  const [minRating, setMinRating] = useState(0);
  const [minYears, setMinYears] = useState(0);

  useEffect(() => {
    setEventType(eventParam);
    setCategory(categoryParam);
  }, [eventParam, categoryParam]);

  const { data: rawVendors = [], isLoading, isFetching } = useQuery({
    queryKey: ['vendors'],
    queryFn: () => base44.entities.Vendor.list('-created_date', 400),
    staleTime: 60 * 1000,
    cacheTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: true,
    refetchOnReconnect: false,
    retry: 1,
    keepPreviousData: true
  });

  const { data: allReviews = [] } = useQuery({
    queryKey: ['all_reviews'],
    queryFn: () => base44.entities.Review.list('-created_date', 150),
    staleTime: 5 * 60 * 1000,
    cacheTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
    retry: 1
  });

  // Normalize vendor data and shuffle for variety on each page reload
  const vendors = useMemo(() => {
    const approved = rawVendors
      .filter(Boolean)
      .map((v) => v.data ? { id: v.id, ...v.data } : v)
      .filter((v) => v && v.id && (!v.status || v.status === 'approved'));

    return [...approved].sort(() => Math.random() - 0.5);
  }, [rawVendors]);

  const filteredVendors = useMemo(() => {
    const searchRanked = searchQuery ? rankVendors(vendors, searchQuery, CATEGORY_LABELS) : vendors;

    let filtered = searchRanked.filter((vendor) => {
      const vendorEvents = vendor.event_type ? Array.isArray(vendor.event_type) ? vendor.event_type : [vendor.event_type] : [];
      const vendorCategories = vendor.category ? Array.isArray(vendor.category) ? vendor.category : [vendor.category] : [];

      const matchesEvent = eventType === "all" || vendorEvents.length === 0 || vendorEvents.includes(eventType);
      const matchesCategory = category === "all" || vendorCategories.length === 0 || vendorCategories.includes(category);
      const matchesPrice = priceRange === "all" || !vendor.price_range || vendor.price_range === priceRange;

      const locationMatches = matchesVendorLocations(vendor, location);

      const matchesRating = minRating === 0 ||
      vendor.rating && vendor.rating >= minRating;

      const matchesYears = minYears === 0 ||
      vendor.years_in_business && vendor.years_in_business >= minYears;

      return matchesEvent && matchesCategory && matchesPrice &&
      locationMatches && matchesRating && matchesYears;
    });

    // Apply sorting
    if (sortBy === "rating") {
      filtered = filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (sortBy === "price_low") {
      filtered = filtered.sort((a, b) => (a.starting_price || Infinity) - (b.starting_price || Infinity));
    } else if (sortBy === "price_high") {
      filtered = filtered.sort((a, b) => (b.starting_price || 0) - (a.starting_price || 0));
    } else if (sortBy === "newest") {
      filtered = filtered.sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
    }

    return filtered;
  }, [vendors, searchQuery, eventType, category, priceRange, sortBy, location, minRating, minYears]);

  const homepageVendors = useMemo(() => {
    return vendors.filter((vendor) => matchesVendorLocations(vendor, location));
  }, [vendors, location]);

  const featuredVendors = useMemo(() => {
    return filteredVendors.filter((v) => v && v.rating >= 4).slice(0, 4);
  }, [filteredVendors]);

  const regularVendors = useMemo(() => {
    const featuredIds = new Set(featuredVendors.map((v) => v.id));
    return filteredVendors.filter((v) => v && !featuredIds.has(v.id));
  }, [filteredVendors, featuredVendors]);

  // Pick a random vendor for promo (vendors with high ratings).
  // Vendor of the Week is set aside until the marketplace has enough approved vendors
  // for the pick to mean something.
  const promoVendor = useMemo(() => {
    if (vendors.length < VENDOR_OF_THE_WEEK_MIN_VENDORS) return null;
    const eligibleVendors = vendors.filter((v) => v.rating >= 4 && v.image_url);
    if (eligibleVendors.length === 0) return null;
    const randomIndex = Math.floor(Date.now() / 86400000) % eligibleVendors.length; // Changes daily
    return eligibleVendors[randomIndex];
  }, [vendors]);

  // Group vendors by event type for homepage display
  const isHomepage = eventType === "all" && category === "all" && !searchQuery;

  // Real number of vendors per occasion (vendorsByEvent below is capped for display).
  const occasionCounts = useMemo(() => {
    const counts = {};
    homepageVendors.forEach((vendor) => {
      const events = vendor.event_type ? (Array.isArray(vendor.event_type) ? vendor.event_type : [vendor.event_type]) : [];
      events.forEach((e) => { counts[e] = (counts[e] || 0) + 1; });
    });
    return counts;
  }, [homepageVendors]);

  const vendorsByEvent = useMemo(() => {
    if (!isHomepage) return [];
    const eventOrder = ["weddings", "parties", "conference", "funeral"];
    const grouped = {};

    // Initialize groups
    eventOrder.forEach((e) => {
      grouped[e] = { eventType: e, vendors: [] };
    });

    homepageVendors.forEach((vendor) => {
      // After normalization, event_type is directly on vendor
      const vendorEvents = vendor.event_type ? Array.isArray(vendor.event_type) ? vendor.event_type : [vendor.event_type] : [];
      if (vendorEvents.length === 0) return; // Skip vendors without event type
      vendorEvents.forEach((eventType) => {
        if (grouped[eventType]) {
          grouped[eventType].vendors.push(vendor);
        }
      });
    });

    // Return groups in the specified order (Weddings, Parties, Conference, Funeral)
    // ALWAYS show weddings and parties, limit vendors per section for performance
    return eventOrder.
    map((eventType) => ({
      ...grouped[eventType],
      vendors: grouped[eventType].vendors.slice(0, vendorsPerSection) // Limit to first 12 vendors per section
    })).
    filter((group) => {
      // Always show Weddings and Parties even if empty
      if (group.eventType === 'weddings' || group.eventType === 'parties') {
        return true;
      }
      // Show other sections only if they have vendors
      return group.vendors.length > 0;
    });
  }, [homepageVendors, isHomepage, vendorsPerSection]);

  const handleClearFilters = () => {
    setEventType("all");
    setCategory("all");
    setPriceRange("all");
    setSearchInput("");
    setSearchQuery("");
    setSortBy("relevance");
    setLocation("");
    setAvailableDate(undefined);
    setMinRating(0);
    setMinYears(0);
  };

  const handleRefresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['vendors'] }),
      queryClient.invalidateQueries({ queryKey: ['all_reviews'] }),
    ]);
  };

  const filterProps = {
    eventType,
    category,
    priceRange,
    onEventChange: setEventType,
    onCategoryChange: setCategory,
    onPriceChange: setPriceRange,
    onClearFilters: handleClearFilters,
    sortBy,
    onSortChange: setSortBy,
    location,
    onLocationChange: setLocation,
    availableDate,
    onAvailableDateChange: setAvailableDate,
    minRating,
    onMinRatingChange: setMinRating,
    minYears,
    onMinYearsChange: setMinYears,
  };

  const rule = "h-px bg-[rgba(59,50,43,0.14)] dark:bg-[rgba(241,232,224,0.16)] mx-5 md:mx-10";

  if (isHomepage) {
    return (
      <PullToRefresh onRefresh={handleRefresh}>
        <div className="min-h-screen bg-cream dark:bg-[#211B16] pb-[82px] md:pb-0">
          <HomeMasthead audience={audience} onAudienceChange={setAudience} vendorCount={vendors.length}>
            <SearchBar
              value={searchInput}
              onChange={setSearchInput}
              onSearch={(q) => setSearchQuery((q || "").trim())}
              location={location}
              onLocationChange={setLocation}
            />
          </HomeMasthead>
          <div className="max-w-[1280px] mx-auto">
            <div className="px-5 pt-6 md:hidden">
              <HomeMobileFilters {...filterProps} />
            </div>
            <HomeOccasionDoors counts={occasionCounts} />
            {promoVendor && (
              <>
                <HomeVendorOfTheWeek vendor={promoVendor} />
                <div className={rule} />
              </>
            )}
            {isLoading ? (
              <div className="px-5 md:px-10 py-8 md:py-12 grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <div key={i} className="space-y-3">
                    <Skeleton className="aspect-[4/5] rounded-none" />
                    <Skeleton className="h-5 w-3/4 rounded-none" />
                    <Skeleton className="h-4 w-1/2 rounded-none" />
                  </div>
                ))}
              </div>
            ) : (
              <HomeNewlyApproved
                vendors={homepageVendors}
                allReviews={allReviews}
                location={location}
                totalCount={homepageVendors.length}
              />
            )}
            <HomeTakePart />
          </div>
          <HomeHowItWorks audience={audience} />
          <HomeTrustStrip audience={audience} vendors={vendors} capped={rawVendors.length >= 400} />
        </div>
      </PullToRefresh>
    );
  }

  return (
    <PullToRefresh onRefresh={handleRefresh}><div className="min-h-screen bg-cream dark:bg-[#211B16] pb-[82px] md:pb-0">
      <div className="max-w-[1280px] mx-auto px-5 md:px-10 py-6 md:py-10">
        <div className="mb-6">
          <SearchBar value={searchInput} onChange={setSearchInput} onSearch={(q) => setSearchQuery((q || "").trim())} location={location} onLocationChange={setLocation} />
        </div>

        <div className="flex gap-8">

          {/* Sidebar Filters - Desktop */}
          <FilterSidebar
            eventType={eventType}
            category={category}
            priceRange={priceRange}
            onEventChange={setEventType}
            onCategoryChange={setCategory}
            onPriceChange={setPriceRange}
            onClearFilters={handleClearFilters}
            sortBy={sortBy}
            onSortChange={setSortBy}
            location={location}
            onLocationChange={setLocation}
            availableDate={availableDate}
            onAvailableDateChange={setAvailableDate}
            minRating={minRating}
            onMinRatingChange={setMinRating}
            minYears={minYears}
            onMinYearsChange={setMinYears}
          />

          <div className="flex-1 min-w-0">
            {/* Mobile Filters - Top */}
            <div className="lg:hidden mb-4">
              <div className="bg-linen dark:bg-[#2A231D] rounded-none border border-[rgba(59,50,43,0.14)] dark:border-[rgba(241,232,224,0.16)] px-4 py-3">
                <FilterControls
                  eventType={eventType}
                  category={category}
                  priceRange={priceRange}
                  onEventChange={setEventType}
                  onCategoryChange={setCategory}
                  onPriceChange={setPriceRange}
                  onClearFilters={handleClearFilters}
                  sortBy={sortBy}
                  onSortChange={setSortBy}
                  location={location}
                  onLocationChange={setLocation}
                  availableDate={availableDate}
                  onAvailableDateChange={setAvailableDate}
                  minRating={minRating}
                  onMinRatingChange={setMinRating}
                  minYears={minYears}
                  onMinYearsChange={setMinYears} />
              </div>
            </div>
        <MarketplaceContent
              isLoading={isLoading}
              filteredVendors={filteredVendors}
              isHomepage={isHomepage}
              vendorsByEvent={vendorsByEvent}
              allReviews={allReviews}
              featuredVendors={featuredVendors}
              regularVendors={regularVendors}
              vendorsPerPage={vendorsPerPage}
              vendorPage={vendorPage}
              isFetching={isFetching}
              onLoadMore={() => setVendorPage((p) => p + 1)}
              searchQuery={searchQuery}
            />
          </div>{/* flex-1 */}
        </div>{/* flex */}
      </div>{/* max-w */}
    </div>{/* min-h-screen */}
    </PullToRefresh>
  );
}