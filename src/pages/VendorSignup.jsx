import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { createPageUrl } from "../utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Store, Loader2, CheckCircle, Send } from "lucide-react";
import VendorForm from "../components/vendor/VendorForm";
import { normalizeVendorName } from "@/utils/vendorUrl";
import { isLiveCountry } from "@/lib/countries";
import { clearLocalDraft, clearAccountDraft } from "@/lib/vendorDraft";
import { canShowPaidPlans } from "@/lib/nativeApp";

export default function VendorSignup() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const authenticated = await base44.auth.isAuthenticated();
        if (!authenticated) {
          base44.auth.redirectToLogin(window.location.href);
          return;
        }
        const currentUser = await base44.auth.me();
        setUser(currentUser);

        // Check for payment success
        if (searchParams.get('success') === 'true') {
          // Paid listing created: the sign-up draft is no longer needed
          clearLocalDraft();
          clearAccountDraft(currentUser.id);
          setPaymentSuccess(true);
          setIsSubmitted(true);
        }

        setIsLoading(false);
      } catch (error) {
        console.error("Auth or data fetch error:", error);
        toast.error("Failed to load page. Please try again.");
        setTimeout(() => {
          navigate(createPageUrl("VendorMarketplace"));
        }, 2000);
      }
    };
    checkAuth();
  }, [navigate, searchParams]);

  const createCheckoutMutation = useMutation({
    mutationFn: async (data) => {
      // Separate Ghana Card (Didit) fields from vendor data. The client-side status is only a hint:
      // the real status is read from Didit on the server when the session is linked to the vendor.
      const {
        didit_session_id, ghana_card_status: _clientStatus,
        ghana_card_number: _n, ghana_card_image_url: _f, ghana_card_back_image_url: _b, ghana_card_selfie_url: _s,
        ...restData
      } = data;

      // Links the Didit session to the vendor and returns the verified status (never blocks the flow)
      const linkGhanaCard = async (vendorId) => {
        if (!didit_session_id) return 'pending';
        try {
          const { data: linked } = await base44.functions.invoke('linkDiditVerification', { vendor_id: vendorId, session_id: didit_session_id });
          return linked?.status || 'pending';
        } catch (err) {
          console.error('Ghana Card verification link failed:', err);
          return 'pending';
        }
      };

      const vendorData = {
        ...restData,
        starting_price: restData.starting_price ? parseFloat(restData.starting_price) : undefined,
        years_in_business: restData.years_in_business ? parseInt(restData.years_in_business) : undefined
      };

      const allVendors = await base44.entities.Vendor.filter({ user_id: user.id });

      // Status and plan fields are admin-only once a listing exists, so they are never sent
      // when re-saving an existing listing. And a listing that is already live can't be
      // overwritten from here: that would skip the review its owner's edits go through.
      const { subscription_type: _plan, status: _status, ...contentOnly } = vendorData;
      const refuseIfLive = (vendor) => {
        if (vendor?.status === 'approved') {
          throw new Error("You already have a live listing with this name. To change it, open Account and choose Edit listing.");
        }
      };

      // Not live in this country yet: save the listing as a waitlist entry.
      // No payment, no Ghana Card, stays pending until we launch there.
      if (!isLiveCountry(vendorData.country)) {
        const waitlistData = { ...vendorData, subscription_type: 'trial', status: 'pending' };
        const existing = allVendors.find(
          (vendor) => normalizeVendorName(vendor.business_name) === normalizeVendorName(vendorData.business_name)
        );
        refuseIfLive(existing);
        let saved;
        try {
          saved = existing
            ? await base44.entities.Vendor.update(existing.id, contentOnly)
            : await base44.entities.Vendor.create({ ...waitlistData, user_id: user.id });
        } catch (err) {
          console.error('Waitlist vendor save failed:', err);
          throw new Error("We couldn't save your listing. Please check that all required fields are filled in correctly and try again.");
        }
        return { waitlist: true, vendorId: saved.id, businessName: vendorData.business_name, country: vendorData.country };
      }
      const existingVendor = allVendors.find(
        (vendor) => normalizeVendorName(vendor.business_name) === normalizeVendorName(vendorData.business_name)
      );

      if (existingVendor) {
        refuseIfLive(existingVendor);
        const reusedVendor = await base44.entities.Vendor.update(existingVendor.id, contentOnly);
        await linkGhanaCard(reusedVendor.id);
        return { reused: true, vendorId: reusedVendor.id };
      }

      // Check if trial is selected. The iPhone app offers only the trial (lib/nativeApp.js).
      if (data.subscription_type === 'trial' || !canShowPaidPlans()) {
        // Count existing trial listings for this user
        const trialCount = allVendors.filter((v) => v.is_trial === true).length;

        if (trialCount >= 3) {
          throw new Error(canShowPaidPlans()
            ? "You've reached the maximum of 3 trial listings. Please choose a paid plan."
            : "You've reached the maximum of 3 trial listings.");
        }

        // Create trial vendor directly without payment
        const trialEndDate = new Date();
        trialEndDate.setMonth(trialEndDate.getMonth() + 1);

        let newVendor;
        try {
          newVendor = await base44.entities.Vendor.create({
            ...vendorData,
            user_id: user.id,
            subscription_type: 'trial',
            is_trial: true,
            subscription_start_date: new Date().toISOString().split('T')[0],
            subscription_end_date: trialEndDate.toISOString().split('T')[0],
            status: 'pending'
          });
        } catch (err) {
          console.error('Vendor creation failed:', err);
          throw new Error("We couldn't create your listing. Please check that all required fields are filled in correctly and try again.");
        }

        const ghanaCardStatus = await linkGhanaCard(newVendor.id);

        return { trial: true, vendorId: newVendor.id, businessName: vendorData.business_name, ghanaCardVerified: ghanaCardStatus === 'verified' };
      }

      // For paid plans, use checkout
      const response = await base44.functions.invoke('createVendorCheckout', {
        subscription_type: data.subscription_type,
        // The Stripe webhook links the Didit session once the vendor is created
        vendorData: didit_session_id ? { ...vendorData, didit_session_id } : vendorData
      });

      return response.data;
    },
    onSuccess: async (data) => {
      if (data.waitlist) {
        try {
          await base44.functions.invoke('notifyVendorSubmission', {
            business_name: `${data.businessName || 'New Vendor'} [waitlist: ${data.country}]`,
            vendor_id: data.vendorId,
            contact_email: user.email,
            country: data.country
          });
        } catch (e) {
          console.error('Failed to notify admin:', e);
        }
        return;
      }

      if (data.reused) {
        toast.success("Your existing listing has been updated.");
        navigate(createPageUrl("ManageListing"));
        return;
      }

      if (data.trial) {
        const needsGhanaCardUpload = !data.ghanaCardVerified;

        // Only show the success toast if the Ghana Card is verified (otherwise the pending dialog shows)
        if (!needsGhanaCardUpload) {
          toast.success("Trial listing created! We'll review it shortly.");
        }

        // Send confirmation email from the backend
        try {
          await base44.functions.invoke("notifyTrialListingSubmitted", {
            vendorId: data.vendorId,
            needsGhanaCardUpload
          });
        } catch (e) {
          console.error('Failed to send vendor confirmation email:', e);
        }

        // Notify admin
        try {
          await base44.functions.invoke('notifyVendorSubmission', {
            business_name: data.businessName || 'New Vendor',
            vendor_id: data.vendorId,
            contact_email: user.email
          });
        } catch (e) {
          console.error('Failed to notify admin:', e);
        }

        // The pending dialog is shown instead when the Ghana Card isn't verified
        if (!needsGhanaCardUpload) {
          setTimeout(() => {
            navigate(createPageUrl("ManageListing"));
          }, 1500);
        }
      } else {
        window.location.href = data.url;
      }
    },
    onError: (error) => {
      console.error("Checkout error:", error);
      toast.error(error.message || "Failed to start checkout. Please try again.");
    }
  });

  const handleSubmit = async (formData) => {
    return new Promise((resolve, reject) => {
      createCheckoutMutation.mutate(formData, {
        onSuccess: (data) => resolve(data),
        onError: (err) => reject(err)
      });
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-cream dark:bg-[#211B16] flex items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-gold-text dark:text-gold-dark" />
      </div>);

  }

  if (isSubmitted && paymentSuccess) {
    return (
      <div className="min-h-screen bg-cream dark:bg-[#211B16] flex items-center justify-center p-6">
        <div className="max-w-md w-full p-8 text-center bg-linen dark:bg-[#2A231D] border border-[rgba(59,50,43,0.14)] dark:border-[rgba(241,232,224,0.16)] rounded-none">
          <CheckCircle className="h-9 w-9 mx-auto text-gold-text dark:text-gold-dark" />
          <h1 className="mt-5 font-serif text-[30px] text-ink dark:text-[#F1E8E0]">Payment successful</h1>
          <p className="mt-3 text-[14px] font-light leading-[1.7] text-[rgba(59,50,43,0.62)] dark:text-[rgba(241,232,224,0.66)]">
            Your subscription is active and your vendor listing is being created. We'll notify you once it's approved and published.
          </p>
          <button
            onClick={() => navigate(createPageUrl("ManageListing"))}
            className="mt-6 w-full min-h-[48px] rounded-none bg-ink dark:bg-[#F1E8E0] text-cream dark:text-[#211B16] text-[13px] font-medium hover:bg-ink-deep transition-colors">
            Go to dashboard
          </button>
        </div>
      </div>);

  }

  return (
    <div className="vendor-editor min-h-screen py-10 md:py-14 px-5 md:px-10 pb-[82px] md:pb-14">
      <div className="max-w-[1000px] mx-auto">
        <div className="text-center mb-9 pb-8 border-b border-[rgba(59,50,43,0.14)] dark:border-[rgba(241,232,224,0.16)]">
          <Store className="h-7 w-7 mx-auto text-gold-text dark:text-gold-dark" />
          <h1 className="mt-4 font-serif text-[30px] md:text-[40px] leading-[1.15] text-ink dark:text-[#F1E8E0]">Create your vendor listing</h1>
          <p className="mt-2 text-[14.5px] font-light text-[rgba(59,50,43,0.62)] dark:text-[rgba(241,232,224,0.66)]">
            Join Khareus and reach thousands of event planners
          </p>
        </div>

        <VendorForm
          initialData={{
            contact_email: user?.email
          }}
          onSubmit={handleSubmit}
          draftUserId={user?.id}
          isSubmitting={createCheckoutMutation.isPending}
          submitLabel="Submit"
          submitIcon={<Send className="h-5 w-5" />} />

      </div>
    </div>);

}