import { Link } from "react-router-dom";
import { ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createPageUrl } from "../../utils";
import { listingPhotoCount, needsMorePhotos, MIN_LISTING_PHOTOS } from "@/lib/listingPhotos";

// Shown on a listing card in My Listings while it has fewer than MIN_LISTING_PHOTOS photos.
// Opens the editor on the photos step.
export default function AddMorePhotosBanner({ vendor }) {
  if (!needsMorePhotos(vendor)) return null;
  const count = listingPhotoCount(vendor);
  return (
    <div className="mb-3 rounded-lg border border-gold/30 bg-gold/10 px-3 py-2.5">
      <div className="flex items-start gap-2">
        <ImagePlus className="h-4 w-4 mt-0.5 shrink-0 text-gold-text dark:text-gold-dark" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-gold-text dark:text-gold-dark">Add more photos</p>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            {`Your listing has ${count} photo${count === 1 ? "" : "s"}. Listings with at least ${MIN_LISTING_PHOTOS} show customers more of your work.`}
          </p>
          <Link to={`${createPageUrl("EditVendor")}?id=${vendor.id}&step=media`}>
            <Button size="sm" variant="outline" className="mt-2 h-7 text-xs border-gold/40 text-gold-text hover:bg-gold/10 dark:text-gold-dark">
              Add photos
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
