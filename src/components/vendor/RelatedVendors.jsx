import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import VendorCard from "../marketplace/VendorCard";
import { Skeleton } from "@/components/ui/skeleton";

export default function RelatedVendors({ currentVendorId, category, eventType, compact = false }) {
  const { data: vendors = [], isLoading } = useQuery({
    queryKey: ['vendors'],
    queryFn: () => base44.entities.Vendor.list('-created_date', 80),
    staleTime: 600000,
    refetchOnWindowFocus: false,
  });

  const currentCategories = (Array.isArray(category) ? category : [category]).filter(Boolean);
  const currentEventTypes = (Array.isArray(eventType) ? eventType : [eventType]).filter(Boolean);

  const relatedVendors = vendors.filter((vendor) => {
    if (vendor.id === currentVendorId) return false;
    const vendorCategories = (Array.isArray(vendor.category) ? vendor.category : [vendor.category]).filter(Boolean);
    const vendorEventTypes = (Array.isArray(vendor.event_type) ? vendor.event_type : [vendor.event_type]).filter(Boolean);
    return vendorCategories.some((item) => currentCategories.includes(item)) || vendorEventTypes.some((item) => currentEventTypes.includes(item));
  }).slice(0, 4);

  if (isLoading) {
    return (
      <div className={compact ? "mt-4" : "mt-8"}>
        <div className={compact ? "grid grid-cols-2 gap-3" : "grid grid-cols-2 gap-x-3 md:gap-x-6 lg:grid-cols-4"}>
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="aspect-[4/5] rounded-none" />
          ))}
        </div>
      </div>
    );
  }

  if (relatedVendors.length === 0) return null;

  if (compact) {
    return (
      <div className="grid grid-cols-2 gap-3">
        {relatedVendors.map((vendor) => (
          <VendorCard key={vendor.id} vendor={vendor} />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 md:gap-x-6 lg:grid-cols-4">
      {relatedVendors.map((vendor) => (
        <VendorCard key={vendor.id} vendor={vendor} />
      ))}
    </div>
  );
}
