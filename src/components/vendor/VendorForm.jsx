import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { CheckCircle, AlertCircle, AlertTriangle, Pencil } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "../../utils";

import VendorWizardProgress from "./VendorWizardProgress";
import StepBusiness from "./steps/StepBusiness";
import StepMedia from "./steps/StepMedia";
import StepContact from "./steps/StepContact";
import StepVerification from "./steps/StepVerification";
import { getVendorLocations } from "@/components/utils/vendorLocations";
import ComingSoonCountryDialog from "@/components/shared/ComingSoonCountryDialog";
import { isLiveCountry, getCountryName, countryFlag } from "@/lib/countries";
import {
  readLocalDraft, writeLocalDraft, clearLocalDraft, hasContent,
  readAccountDraft, saveAccountDraft, clearAccountDraft,
} from "@/lib/vendorDraft";

const DEFAULT_FORM_DATA = {
  business_name: "",
  slogan: "",
  country: "GH",
  event_type: [],
  category: [],
  description: "",
  location: "",
  locations: [],
  starting_price: "",
  contact_email: "",
  contact_phone: "",
  website: "",
  instagram: "",
  facebook: "",
  twitter: "",
  tiktok: "",
  linkedin: "",
  image_url: "",
  gallery_images: [],
  gallery_videos: [],
  services: [],
  years_in_business: "",
  price_currency: "GHS",
  subscription_type: "trial",
  // Didit Ghana Card verification (status shown in the form; the server re-checks it with Didit)
  didit_session_id: "",
  ghana_card_status: "",
};

const NAME_CHANGE_REASONS = [
  "Rebranding / Business name change",
  "Spelling correction",
  "Legal name change",
  "Merger or acquisition",
  "Franchise name update",
  "Other",
];

// draftUserId: on vendor sign-up, the signed-in user's id. Unfinished sign-ups are then also
// saved to their account, so they can carry on from another device.
export default function VendorForm({ initialData, onSubmit, isSubmitting, submitLabel = "Submit Listing", submitIcon = null, draftUserId = null }) {
  const isEditMode = !!initialData?.id;

  // New listings start from the draft saved on this device, if any
  const [localDraft] = useState(() => (isEditMode ? null : readLocalDraft()));
  const [formData, setFormData] = useState(() => (localDraft ? { ...DEFAULT_FORM_DATA, ...localDraft.data } : DEFAULT_FORM_DATA));
  // "Add more photos" links from My Listings open an existing listing straight on the photos step.
  const [step, setStep] = useState(() => {
    if (isEditMode) return new URLSearchParams(window.location.search).get("step") === "media" ? 1 : 0;
    return localDraft?.step || 0;
  });

  // Account draft: checked once before anything is saved, so a newer draft from another
  // device isn't overwritten by this device's older one.
  const syncToAccount = !isEditMode && !!draftUserId;
  const [accountChecked, setAccountChecked] = useState(!syncToAccount);
  const accountDraftId = useRef(null);
  const lastSaved = useRef(localDraft ? JSON.stringify([localDraft.data, localDraft.step]) : null);
  const accountTimer = useRef(null);
  const submitted = useRef(false);

  const [nameChangeDialogOpen, setNameChangeDialogOpen] = useState(false);
  const [nameChangeReasons, setNameChangeReasons] = useState([]);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [ghanaCardPendingDialogOpen, setGhanaCardPendingDialogOpen] = useState(false);
  const [submittedVendorId, setSubmittedVendorId] = useState(null);
  const [comingSoonOpen, setComingSoonOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!syncToAccount) return;
    let cancelled = false;
    readAccountDraft(draftUserId).then((remote) => {
      if (cancelled) return;
      if (remote) {
        accountDraftId.current = remote.id;
        const remoteIsNewer = !localDraft?.savedAt || (remote.savedAt && remote.savedAt > localDraft.savedAt);
        if (remoteIsNewer && hasContent(remote.data, remote.step)) {
          setFormData((prev) => ({ ...DEFAULT_FORM_DATA, ...remote.data, contact_email: remote.data.contact_email || prev.contact_email }));
          setStep(Math.min(Math.max(remote.step || 0, 0), 3));
          toast.success("We've restored the listing you started earlier.");
        }
      }
      setAccountChecked(true);
    });
    return () => { cancelled = true; };
  }, [syncToAccount, draftUserId]);

  // Save the draft whenever the form or step changes (new listings only). The Didit session
  // id is kept so a reload doesn't lose a finished verification; its status isn't stored.
  useEffect(() => {
    if (isEditMode || !accountChecked || submitted.current) return;
    const snapshot = JSON.stringify([formData, step]);
    if (snapshot === lastSaved.current) return;
    lastSaved.current = snapshot;
    const savedAt = new Date().toISOString();
    writeLocalDraft(formData, step, savedAt);

    if (syncToAccount && hasContent(formData, step)) {
      clearTimeout(accountTimer.current);
      accountTimer.current = setTimeout(async () => {
        if (submitted.current) return;
        accountDraftId.current = await saveAccountDraft(draftUserId, accountDraftId.current, formData, step, savedAt);
      }, 1500);
    }
  }, [formData, step, isEditMode, accountChecked, syncToAccount, draftUserId]);

  useEffect(() => () => clearTimeout(accountTimer.current), []);

  // Load verification data for edit mode
  useEffect(() => {
    if (initialData?.id) {
      base44.entities.VendorVerification.filter({ vendor_id: initialData.id })
        .then((verifications) => {
          if (verifications.length > 0) {
            const v = verifications[0];
            setFormData((prev) => ({
              ...prev,
              didit_session_id: v.didit_session_id || "",
              ghana_card_status: v.didit_session_id ? v.ghana_card_status || "pending" : "",
            }));
          }
        })
        .catch(() => {});
    }
  }, [initialData?.id]);

  useEffect(() => {
    if (initialData) {
      setFormData((prev) => {
        const merged = { ...prev };
        // For new listings, only apply initialData fields that have actual values
        // so we don't overwrite localStorage draft data with empty values
        if (!isEditMode) {
          Object.entries(initialData).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== "") {
              merged[key] = value;
            }
          });
        } else {
          // In edit mode, apply all initialData
          Object.assign(merged, initialData);
        }
        return {
          ...merged,
          // Older listings only have a single location
          locations: Array.isArray(merged.locations) && merged.locations.length ? merged.locations : (merged.location ? [merged.location] : []),
          gallery_images: merged.gallery_images || [],
          gallery_videos: merged.gallery_videos || [],
          event_type: Array.isArray(merged.event_type) ? merged.event_type : merged.event_type ? [merged.event_type] : [],
          category: Array.isArray(merged.category) ? merged.category : merged.category ? [merged.category] : [],
          services: Array.isArray(merged.services) ? merged.services : merged.services ? merged.services.split(", ") : [],
          starting_price: merged.starting_price?.toString() || "",
          years_in_business: merged.years_in_business?.toString() || "",
        };
      });
    }
  }, [initialData]);

  const isWaitlist = !isLiveCountry(formData.country);
  const isGhana = (formData.country || "GH") === "GH";
  const hasGhanaCard = !isGhana || (!!formData.didit_session_id && formData.ghana_card_status === "verified");

  const handleSubmit = () => {
    if (!formData.business_name || formData.event_type.length === 0 || formData.category.length === 0) {
      toast.error("Please fill in all required fields (Business Name, Event Type, Category)");
      setStep(0);
      return;
    }

    // Check if name has changed (edit mode only — existing approved listing)
    if (isEditMode && initialData.business_name && formData.business_name !== initialData.business_name) {
      setNameChangeDialogOpen(true);
      return;
    }

    setReviewDialogOpen(true);
  };

  const confirmSubmit = async () => {
    setReviewDialogOpen(false);
    let result;
    try {
      result = await onSubmit(formData);
    } catch {
      // The page has already shown the error. The draft is kept so nothing has to be retyped.
      return;
    }
    // Clear the draft only once the listing exists. A paid plan returns a checkout link
    // instead: the draft stays until payment succeeds (VendorSignup clears it then).
    if (!isEditMode && !result?.url) {
      submitted.current = true;
      clearTimeout(accountTimer.current);
      clearLocalDraft();
      if (syncToAccount) clearAccountDraft(draftUserId);
    }
    if (result?.waitlist) {
      setComingSoonOpen(true);
      return;
    }
    // If no Ghana Card and we got a vendorId back, show pending dialog
    if (!hasGhanaCard && result?.vendorId) {
      setSubmittedVendorId(result.vendorId);
      setGhanaCardPendingDialogOpen(true);
    }
  };

  const confirmNameChange = () => {
    if (nameChangeReasons.length === 0) {
      toast.error("Please select at least one reason for the name change");
      return;
    }
    setNameChangeDialogOpen(false);
    onSubmit({ ...formData, name_change_reasons: nameChangeReasons });
  };

  return (
    <div className="vendor-editor-form">
      <VendorWizardProgress currentStep={step} />

      {step === 0 && (
        <StepBusiness
          formData={formData}
          setFormData={setFormData}
          onNext={() => setStep(1)}
          initialData={initialData}
        />
      )}

      {step === 1 && (
        <StepMedia
          formData={formData}
          setFormData={setFormData}
          onNext={() => setStep(2)}
          onBack={() => setStep(0)}
        />
      )}

      {step === 2 && (
        <StepContact
          formData={formData}
          setFormData={setFormData}
          onNext={() => setStep(3)}
          onBack={() => setStep(1)}
        />
      )}

      {step === 3 && (
        <StepVerification
          formData={formData}
          setFormData={setFormData}
          onBack={() => setStep(2)}
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
          submitLabel={submitLabel}
          submitIcon={submitIcon}
          autoOpenVerification={!isEditMode}
        />
      )}

      {/* Review Confirmation Dialog */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              Submit Listing for Review
            </DialogTitle>
            <DialogDescription className="pt-2">
              Your listing <strong>"{formData.business_name}"</strong> will be submitted and reviewed by our team before it goes live on Khareus.
            </DialogDescription>
          </DialogHeader>
          <div className="bg-cream dark:bg-[#211B16] border border-[rgba(59,50,43,0.14)] dark:border-[rgba(241,232,224,0.16)] rounded-none p-4 space-y-2 text-[13.5px] font-light text-ink dark:text-[#F1E8E0]">
            <p><strong>Business:</strong> {formData.business_name}</p>
            <p><strong>Country:</strong> {countryFlag(formData.country || "GH")} {getCountryName(formData.country || "GH")}</p>
            {formData.event_type.length > 0 && <p><strong>Event Types:</strong> {formData.event_type.join(", ")}</p>}
            {formData.category.length > 0 && <p><strong>Categories:</strong> {formData.category.length} selected</p>}
            {getVendorLocations(formData).length > 0 && <p><strong>{getVendorLocations(formData).length > 1 ? "Locations" : "Location"}:</strong> {getVendorLocations(formData).join(" · ")}</p>}
            {!isWaitlist && <p><strong>Plan:</strong> {formData.subscription_type?.charAt(0).toUpperCase() + formData.subscription_type?.slice(1)}</p>}
          </div>
          {isWaitlist && (
            <div className="flex items-start gap-2 bg-[rgba(169,126,46,0.08)] border border-[rgba(169,126,46,0.35)] rounded-none p-3">
              <AlertTriangle className="h-4 w-4 text-gold-text dark:text-gold-dark shrink-0 mt-0.5" />
              <p className="text-[13px] font-light text-[rgba(59,50,43,0.72)] dark:text-[rgba(241,232,224,0.72)]">Khareus isn't live in {getCountryName(formData.country)} yet. We'll save your listing and let you know as soon as we launch there.</p>
            </div>
          )}
          {!isWaitlist && !hasGhanaCard && (
            <div className="flex items-start gap-2 bg-[rgba(169,126,46,0.08)] border border-[rgba(169,126,46,0.35)] rounded-none p-3">
              <AlertTriangle className="h-4 w-4 text-gold-text dark:text-gold-dark shrink-0 mt-0.5" />
              <p className="text-[13px] font-light text-[rgba(59,50,43,0.72)] dark:text-[rgba(241,232,224,0.72)]">Your Ghana Card isn't verified yet. Your listing will be submitted with Ghana Card verification pending and will stay pending until verification is completed. You can finish it later by editing your listing.</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialogOpen(false)}>Go Back</Button>
            <Button onClick={confirmSubmit} className="rounded-none bg-ink hover:bg-ink-deep text-cream text-[13px] font-medium min-h-[44px]">Confirm & Submit</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ghana Card Pending Dialog */}
      <Dialog open={ghanaCardPendingDialogOpen} onOpenChange={setGhanaCardPendingDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              Listing Submitted Successfully!
            </DialogTitle>
            <DialogDescription className="pt-2">
              Your listing <strong>"{formData.business_name}"</strong> has been submitted for review.
            </DialogDescription>
          </DialogHeader>
          <div className="bg-[rgba(169,126,46,0.08)] border border-[rgba(169,126,46,0.35)] rounded-none p-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-5 w-5 text-gold-text dark:text-gold-dark shrink-0 mt-0.5" />
              <div>
                <p className="text-[12px] font-medium text-gold-text dark:text-gold-dark">Ghana Card verification pending</p>
                <p className="text-[13px] font-light text-[rgba(59,50,43,0.72)] dark:text-[rgba(241,232,224,0.72)] mt-1.5">
                  Your listing will remain pending until your Ghana Card is verified. It updates automatically once Didit finishes the check, or you can complete verification by editing your listing.
                </p>
              </div>
            </div>
          </div>
          <p className="text-sm text-slate-600">A confirmation email has been sent with a link to edit your listing.</p>
          <DialogFooter className="flex flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setGhanaCardPendingDialogOpen(false);
                if (submittedVendorId) {
                  navigate(`/EditVendor?id=${submittedVendorId}`);
                }
              }}
              className="gap-2"
            >
              <Pencil className="h-4 w-4" /> Edit Listing Now
            </Button>
            <Button
              onClick={() => {
                setGhanaCardPendingDialogOpen(false);
                navigate('/ManageListing');
              }}
              className="rounded-none bg-ink hover:bg-ink-deep text-cream text-[13px] font-medium min-h-[44px]"
            >
              Go to Dashboard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ComingSoonCountryDialog
        open={comingSoonOpen}
        onOpenChange={setComingSoonOpen}
        countryCode={formData.country}
        kind="listing"
        onDone={() => navigate('/ManageListing')}
      />

      {/* Name Change Dialog */}
      <Dialog open={nameChangeDialogOpen} onOpenChange={setNameChangeDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-amber-500" />
              Business Name Change
            </DialogTitle>
            <DialogDescription>
              You're changing your business name from <strong>{initialData?.business_name}</strong> to <strong>{formData.business_name}</strong>.
              This requires admin approval. Please select the reason(s):
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            {NAME_CHANGE_REASONS.map((reason) => (
              <div key={reason} className="flex items-start space-x-3">
                <Checkbox
                  id={reason}
                  checked={nameChangeReasons.includes(reason)}
                  onCheckedChange={(checked) => {
                    if (checked) setNameChangeReasons([...nameChangeReasons, reason]);
                    else setNameChangeReasons(nameChangeReasons.filter((r) => r !== reason));
                  }}
                />
                <label htmlFor={reason} className="text-sm font-medium leading-none cursor-pointer">{reason}</label>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setNameChangeDialogOpen(false); setNameChangeReasons([]); }}>Cancel</Button>
            <Button onClick={confirmNameChange} className="rounded-none bg-ink hover:bg-ink-deep text-cream text-[13px] font-medium min-h-[44px]">Confirm & Submit for Approval</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}