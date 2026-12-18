import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PANEL, H2, SUB, LABEL, INPUT, BTN_PRIMARY, BTN_GHOST, DROP } from "./wizardStyles";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from "@/components/ui/command";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Upload, Loader2, X, Plus, Facebook, Check, ArrowRight, ArrowLeft } from "lucide-react";
import { CURRENCY_OPTIONS } from "@/components/utils/currency";
import MultiLocationInput from "@/components/vendor/MultiLocationInput";
import { getVendorLocations, locationFields } from "@/components/utils/vendorLocations";
import { uploadImage, uploadImages } from "@/lib/uploadImages";
import { listingPhotoCount, MIN_LISTING_PHOTOS } from "@/lib/listingPhotos";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const COMMON_SERVICES = [
  "Photography", "Videography", "Catering", "DJ Services", "Live Band",
  "Event Planning", "Decoration", "Florist", "Venue Rental", "Security",
  "Valet Parking", "Makeup", "Hair Styling", "Dress Rental", "Suit Rental",
  "Cake Design", "Bartending", "Lighting", "Sound System", "Invitation Design",
  "MC / Host", "Transportation", "Photo Booth", "Tent Rental", "Table & Chair Rental",
];

export default function StepMedia({ formData, setFormData, onNext, onBack }) {
  const [imageUploading, setImageUploading] = useState(false);
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [galleryProgress, setGalleryProgress] = useState(null);
  const [videoUploading, setVideoUploading] = useState(false);
  const [serviceInput, setServiceInput] = useState("");
  const [fewPhotosOpen, setFewPhotosOpen] = useState(false);
  const photoCount = listingPhotoCount(formData);
  const photosShort = MIN_LISTING_PHOTOS - photoCount;

  const handleMainImageUpload = async (e) => {
    const file = e.target.files?.[0];
    // Clear the picker so choosing the same photo again after a failure still works.
    e.target.value = "";
    if (!file) return;
    setImageUploading(true);
    try {
      const url = await uploadImage(file, { context: "vendor_cover" });
      setFormData((prev) => ({ ...prev, image_url: url }));
      toast.success("Image uploaded!");
    } catch (error) {
      console.error("Main image upload failed:", error);
      toast.error("That photo didn't upload. Check your connection and try again, or pick a different photo.");
    } finally { setImageUploading(false); }
  };

  const handleGalleryUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;
    setGalleryUploading(true);
    setGalleryProgress({ done: 0, total: files.length });
    try {
      // Each photo is added as soon as it finishes, so one failure doesn't lose the rest.
      const { urls, failed } = await uploadImages(files, {
        onUploaded: (url) => setFormData((prev) => ({ ...prev, gallery_images: [...(prev.gallery_images || []), url] })),
        onProgress: (done, total) => setGalleryProgress({ done, total }),
        context: "vendor_gallery",
      });
      if (failed.length === 0) {
        toast.success(`${urls.length} photo${urls.length === 1 ? "" : "s"} uploaded!`);
      } else if (urls.length > 0) {
        toast.warning(`${urls.length} uploaded, ${failed.length} didn't (${failed.slice(0, 3).join(", ")}${failed.length > 3 ? "…" : ""}). Try those again.`);
      } else {
        toast.error("None of the photos uploaded. Check your connection and try again.");
      }
    } finally {
      setGalleryUploading(false);
      setGalleryProgress(null);
    }
  };

  const handleFacebookImport = async () => {
    const redirectUri = `${window.location.origin}/SocialCallback`;
    try {
      const { url } = await base44.functions.invoke('socialMedia', { action: 'get_auth_url', redirectUri }).then((res) => res.data);
      const w = 600, h = 700;
      const popup = window.open(url, "Facebook Login", `width=${w},height=${h},left=${(screen.width - w) / 2},top=${(screen.height - h) / 2}`);
      const handler = async (event) => {
        if (event.origin !== window.location.origin) return;
        if (event.data.type === "SOCIAL_AUTH_SUCCESS") {
          window.removeEventListener("message", handler);
          popup.close();
          toast.info("Fetching photos from Facebook...");
          setGalleryUploading(true);
          try {
            const { images } = await base44.functions.invoke('socialMedia', { action: 'fetch_photos', code: event.data.code, redirectUri }).then((r) => r.data);
            if (images?.length > 0) {
              setFormData((prev) => ({ ...prev, gallery_images: [...(prev.gallery_images || []), ...images] }));
              toast.success(`Imported ${images.length} photos from Facebook!`);
            } else { toast.info("No uploaded photos found."); }
          } catch { toast.error("Failed to fetch photos"); }
          finally { setGalleryUploading(false); }
        } else if (event.data.type === "SOCIAL_AUTH_ERROR") {
          window.removeEventListener("message", handler);
          popup.close();
          toast.error("Facebook connection failed");
        }
      };
      window.addEventListener("message", handler);
    } catch { toast.error("Failed to initialize Facebook connection"); }
  };

  const handleVideoUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;
    setVideoUploading(true);
    try {
      const results = await Promise.all(files.map((f) => base44.integrations.Core.UploadFile({ file: f })));
      setFormData((prev) => ({ ...prev, gallery_videos: [...(prev.gallery_videos || []), ...results.map((r) => r.file_url)] }));
      toast.success(`${files.length} video(s) uploaded!`);
    } catch { toast.error("Failed to upload some videos"); }
    finally { setVideoUploading(false); }
  };

  const addService = (service) => {
    if (service && !(formData.services || []).includes(service)) {
      setFormData((prev) => ({ ...prev, services: [...prev.services, service] }));
    }
    setServiceInput("");
  };

  return (
    <div className={PANEL}>
      <h2 className={H2}>Showcase your work</h2>
      <p className={SUB}>Add images, videos, describe your services and set pricing.</p>

      <div className="mt-6 space-y-6">
        {/* Main Image + Gallery */}
        <div className="grid md:grid-cols-3 gap-6">
          <div>
            <p className={`${LABEL} mb-2`}>Main business image</p>
            <div className={`${DROP} text-center`}>
              {formData.image_url ? (
                <div className="relative">
                  <img src={formData.image_url} alt="Business" className="w-full h-48 object-cover" />
                  <button type="button" onClick={() => setFormData((p) => ({ ...p, image_url: "" }))} className="absolute top-2 right-2 p-1.5 bg-ink text-cream hover:bg-ink-deep"><X className="h-3.5 w-3.5" /></button>
                </div>
              ) : (
                <label className="cursor-pointer block py-8">
                  <input type="file" accept="image/*" onChange={handleMainImageUpload} className="hidden" disabled={imageUploading} />
                  {imageUploading ? <Loader2 className="h-8 w-8 mx-auto text-gold-text dark:text-gold-dark animate-spin" /> : (
                    <>
                      <Upload className="h-8 w-8 mx-auto text-gold-text dark:text-gold-dark mb-2" />
                      <p className="text-[13px] text-ink dark:text-[#F1E8E0]">Click to upload</p>
                      <p className="text-[11px] font-light text-[rgba(59,50,43,0.45)] dark:text-[rgba(241,232,224,0.5)] mt-1">Cover photo</p>
                    </>
                  )}
                </label>
              )}
            </div>
          </div>

          <div>
            <p className={`${LABEL} mb-2`}>Portfolio gallery</p>
            <p className={`text-[11.5px] mb-2 ${photosShort > 0 ? "text-gold-text dark:text-gold-dark" : "text-[rgba(59,50,43,0.6)] dark:text-[rgba(241,232,224,0.6)]"}`}>
              {photosShort > 0
                ? `${photoCount} of ${MIN_LISTING_PHOTOS} photos. Add ${photosShort} more so customers can see your work.`
                : `${photoCount} photos added. Nice.`}
            </p>
            <div className={DROP}>
              <div className="grid grid-cols-3 gap-2 mb-3">
                {(formData.gallery_images || []).map((url, i) => (
                  <div key={i} className="relative aspect-square">
                    <img src={url} alt={`Gallery ${i + 1}`} className="w-full h-full object-cover" />
                    <button type="button" onClick={() => setFormData((p) => ({ ...p, gallery_images: p.gallery_images.filter((_, idx) => idx !== i) }))} className="absolute top-1 right-1 p-1 bg-ink text-cream hover:bg-ink-deep"><X className="h-3 w-3" /></button>
                  </div>
                ))}
                <label className="aspect-square border border-dashed border-[rgba(59,50,43,0.28)] dark:border-[rgba(241,232,224,0.16)] flex items-center justify-center cursor-pointer hover:border-[#A97E2E]">
                  <input type="file" accept="image/*" multiple onChange={handleGalleryUpload} className="hidden" disabled={galleryUploading} />
                  {galleryUploading ? (
                    <span className="flex flex-col items-center gap-1">
                      <Loader2 className="h-5 w-5 text-gold-text dark:text-gold-dark animate-spin" />
                      {galleryProgress && galleryProgress.total > 1 && (
                        <span className="text-[11px] text-gold-text dark:text-gold-dark">{galleryProgress.done} of {galleryProgress.total}</span>
                      )}
                    </span>
                  ) : <Plus className="h-5 w-5 text-gold-text dark:text-gold-dark" />}
                </label>
              </div>
              {galleryUploading && (
                <p className="text-[11.5px] text-[rgba(59,50,43,0.6)] dark:text-[rgba(241,232,224,0.6)] mb-2">Uploading photos. Please wait for them to finish before saving.</p>
              )}
              <div className="flex flex-col gap-3 mt-4">
                <div className="relative"><div className="absolute inset-0 flex items-center"><span className="w-full border-t border-[rgba(59,50,43,0.14)] dark:border-[rgba(241,232,224,0.16)]" /></div><div className="relative flex justify-center"><span className="bg-cream dark:bg-[#211B16] px-2 text-[12px] font-medium text-[rgba(59,50,43,0.45)] dark:text-[rgba(241,232,224,0.5)]">Or import from</span></div></div>
                <button type="button" onClick={handleFacebookImport} className={`${BTN_GHOST} w-full`} disabled={galleryUploading}>
                  <Facebook className="h-4 w-4" /> Facebook
                </button>
              </div>
            </div>
          </div>

          <div>
            <p className={`${LABEL} mb-2`}>Portfolio videos</p>
            <div className={DROP}>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {(formData.gallery_videos || []).map((url, i) => (
                  <div key={i} className="relative aspect-video">
                    <video src={url} className="w-full h-full object-cover" controls />
                    <button type="button" onClick={() => setFormData((p) => ({ ...p, gallery_videos: p.gallery_videos.filter((_, idx) => idx !== i) }))} className="absolute top-1 right-1 p-1 bg-ink text-cream hover:bg-ink-deep"><X className="h-3 w-3" /></button>
                  </div>
                ))}
                <label className="aspect-video border border-dashed border-[rgba(59,50,43,0.28)] dark:border-[rgba(241,232,224,0.16)] flex items-center justify-center cursor-pointer hover:border-[#A97E2E]">
                  <input type="file" accept="video/*" multiple onChange={handleVideoUpload} className="hidden" disabled={videoUploading} />
                  {videoUploading ? <Loader2 className="h-5 w-5 text-gold-text dark:text-gold-dark animate-spin" /> : <Plus className="h-5 w-5 text-gold-text dark:text-gold-dark" />}
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Description */}
        <div>
          <p className={LABEL}>Description</p>
          <div className="mt-2 [&_.ql-toolbar]:rounded-none [&_.ql-container]:rounded-none [&_.ql-toolbar]:border-[rgba(59,50,43,0.28)] [&_.ql-container]:border-[rgba(59,50,43,0.28)]">
            <ReactQuill
              theme="snow"
              value={formData.description || ""}
              onChange={(value) => setFormData({ ...formData, description: value })}
              placeholder="Describe your services and what makes you unique..."
              modules={{ toolbar: [[{ header: [1, 2, 3, false] }], ['bold', 'italic', 'underline'], [{ list: 'ordered' }, { list: 'bullet' }], ['link'], ['clean']] }}
            />
          </div>
        </div>

        {/* Services */}
        <div>
          <p className={`${LABEL} mb-2`}>Services offered</p>
          <div className="flex flex-wrap gap-2 mb-3">
            {(formData.services || []).map((service, i) => (
              <span key={i} className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#A97E2E] bg-[rgba(169,126,46,0.1)] text-[12.5px] text-gold-text dark:text-gold-dark">
                {service}
                <button onClick={() => setFormData((p) => ({ ...p, services: p.services.filter((s) => s !== service) }))}><X className="h-3 w-3" /></button>
              </span>
            ))}
          </div>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" role="combobox" className="w-full h-11 justify-between text-left font-normal rounded-none bg-cream dark:bg-[#211B16] border-[rgba(59,50,43,0.28)] dark:border-[rgba(241,232,224,0.16)] text-[13px] text-[rgba(59,50,43,0.62)] dark:text-[rgba(241,232,224,0.66)]">
                {serviceInput || "Type or select a service..."} <Plus className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[300px] p-0" align="start">
              <Command>
                <CommandInput placeholder="Search services..." value={serviceInput} onValueChange={setServiceInput} />
                <CommandEmpty>
                  <button type="button" className="w-full text-left px-2 py-1.5 text-sm text-gold-text dark:text-gold-dark hover:bg-[rgba(169,126,46,0.08)]" onClick={() => addService(serviceInput)}>
                    Add "{serviceInput}"
                  </button>
                </CommandEmpty>
                <CommandGroup className="max-h-64 overflow-auto">
                  {COMMON_SERVICES.map((s) => (
                    <CommandItem key={s} onSelect={() => addService(s)}>
                      <Check className={cn("mr-2 h-4 w-4", (formData.services || []).includes(s) ? "opacity-100" : "opacity-0")} /> {s}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </Command>
            </PopoverContent>
          </Popover>
        </div>

        {/* Location + Price */}
        <div>
          <p className={LABEL}>Locations you serve</p>
          <MultiLocationInput
            value={getVendorLocations(formData)}
            onChange={(list) => setFormData({ ...formData, ...locationFields(list) })}
            className="mt-2"
          />
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <p className={LABEL}>Years in business</p>
            <Input type="number" value={formData.years_in_business} onChange={(e) => setFormData({ ...formData, years_in_business: e.target.value })} placeholder="e.g., 5" className={INPUT} />
          </div>
          <div>
            <p className={LABEL}>Starting price</p>
            <div className="flex gap-2 mt-2">
              <Select value={formData.price_currency || "GHS"} onValueChange={(val) => setFormData({ ...formData, price_currency: val })}>
                <SelectTrigger className="w-[120px] h-11 shrink-0 rounded-none bg-cream dark:bg-[#211B16] border-[rgba(59,50,43,0.28)] dark:border-[rgba(241,232,224,0.16)]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CURRENCY_OPTIONS.map((c) => (<SelectItem key={c.code} value={c.code}>{c.symbol} {c.code}</SelectItem>))}
                </SelectContent>
              </Select>
              <Input type="number" value={formData.starting_price} onChange={(e) => setFormData({ ...formData, starting_price: e.target.value })} placeholder="e.g., 500" className="h-11 mt-0 rounded-none bg-cream dark:bg-[#211B16] border-[rgba(59,50,43,0.28)] dark:border-[rgba(241,232,224,0.16)]" />
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-between mt-8">
        <button type="button" onClick={onBack} className={BTN_GHOST}><ArrowLeft className="h-4 w-4" /> Back</button>
        <button type="button" onClick={() => {
          if (imageUploading || galleryUploading || videoUploading) {
            toast.info("Please wait for your uploads to finish.");
            return;
          }
          if (!formData.image_url) {
            toast.error("Please upload a main business image before continuing.");
            return;
          }
          // Asked, not required: some businesses really do have only a logo to show.
          if (photoCount < MIN_LISTING_PHOTOS) {
            setFewPhotosOpen(true);
            return;
          }
          onNext();
        }} className={BTN_PRIMARY}>Next <ArrowRight className="h-4 w-4" /></button>
      </div>

      <Dialog open={fewPhotosOpen} onOpenChange={setFewPhotosOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a few more photos?</DialogTitle>
            <DialogDescription>
              {`Your listing has ${photoCount} photo${photoCount === 1 ? "" : "s"}. Listings with at least ${MIN_LISTING_PHOTOS} photos give customers a much better idea of your work. You can also add more later from My Listings.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <button type="button" className={BTN_GHOST} onClick={() => { setFewPhotosOpen(false); onNext(); }}>Continue anyway</button>
            <button type="button" className={BTN_PRIMARY} onClick={() => setFewPhotosOpen(false)}>Add more photos</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}