// How many photos a listing should have before we stop asking for more.
// The cover photo counts, so 3 means a cover plus two gallery photos.
export const MIN_LISTING_PHOTOS = 3;

/** Cover photo plus gallery photos on a vendor listing (or the wizard's form data). */
export function listingPhotoCount(vendor) {
  const gallery = Array.isArray(vendor?.gallery_images) ? vendor.gallery_images.filter(Boolean) : [];
  return (vendor?.image_url ? 1 : 0) + gallery.length;
}

export function needsMorePhotos(vendor) {
  return listingPhotoCount(vendor) < MIN_LISTING_PHOTOS;
}
