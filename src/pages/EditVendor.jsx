import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "../utils";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Store, Loader2, ArrowLeft, ExternalLink } from "lucide-react";
import VendorForm from "../components/vendor/VendorForm";
import { getVendorUrl } from "../utils/vendorUrl";
import { EDITABLE_FIELDS } from "@/lib/vendorPendingChanges";

export default function EditVendor() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const vendorId = urlParams.get("id");
  const isAdminEdit = urlParams.get("admin") === "true";
  
  const [user, setUser] = useState(null);
  const [vendor, setVendor] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Changes waiting for review are what the vendor last saved: edit from those, not from
  // the live listing, or newly added photos look lost and saving again would drop them.
  const formInitialData = useMemo(() => {
    if (!vendor) return vendor;
    const pending = vendor.has_pending_changes && vendor.pending_changes && typeof vendor.pending_changes === "object"
      ? vendor.pending_changes
      : null;
    if (!pending) return vendor;
    const merged = { ...vendor };
    EDITABLE_FIELDS.forEach((key) => {
      if (pending[key] !== undefined && pending[key] !== null) merged[key] = pending[key];
    });
    return merged;
  }, [vendor]);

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
        
        if (!vendorId) {
          toast.error("Vendor ID not provided.");
          navigate(createPageUrl("ManageListing"));
          return;
        }

        const vendors = await base44.entities.Vendor.filter({ id: vendorId });
        const existingVendor = vendors[0];
        
        if (!existingVendor) {
          toast.error("Vendor not found.");
          navigate(createPageUrl("ManageListing"));
          return;
        }

        // Check if user owns this vendor
        if (existingVendor.user_id !== currentUser.id && currentUser.role !== 'admin') {
          toast.error("You don't have permission to edit this vendor.");
          navigate(createPageUrl("ManageListing"));
          return;
        }
        
        setVendor(existingVendor);
        setIsLoading(false);
      } catch (error) {
        console.error("Auth or data fetch error:", error);
        toast.error("Failed to load vendor. Please try again.");
        setTimeout(() => {
          navigate(createPageUrl("ManageListing"));
        }, 2000);
      }
    };
    checkAuth();
  }, [navigate, vendorId]);

  const updateVendorMutation = useMutation({
    mutationFn: async (data) => {
      // Separate Ghana Card (Didit) fields from vendor data; the status is set server-side from Didit
      const {
        didit_session_id, ghana_card_status: _clientStatus,
        ghana_card_number: _n, ghana_card_image_url: _f, ghana_card_back_image_url: _b, ghana_card_selfie_url: _s,
        ...restData
      } = data;

      // Track changes
      const changes = [];
      Object.keys(restData).forEach(key => {
        const oldVal = vendor[key];
        const newVal = restData[key];
        if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
          changes.push(key);
        }
      });

      const pendingChanges = {
        ...restData,
        starting_price: restData.starting_price ? parseFloat(restData.starting_price) : undefined,
        years_in_business: restData.years_in_business ? parseInt(restData.years_in_business) : undefined,
      };

      // Check if business_name is being changed
      const nameChanged = vendor.business_name !== restData.business_name;
      const nameChangeReasons = restData.name_change_reasons || [];

      // Link a new Didit Ghana Card verification to this listing (non-blocking)
      if (didit_session_id) {
        const verifications = await base44.entities.VendorVerification.filter({ vendor_id: vendor.id }).catch(() => []);
        if (verifications[0]?.didit_session_id !== didit_session_id || verifications[0]?.ghana_card_status !== 'verified') {
          try {
            await base44.functions.invoke('linkDiditVerification', { vendor_id: vendor.id, session_id: didit_session_id });
          } catch (err) {
            console.error('Ghana Card verification link failed:', err);
            toast.info("Your changes were saved but Ghana Card verification couldn't be attached. Please try again.");
          }
        }
      }

      // Include name change reasons inside pending_changes so admin can see them
      if (nameChanged && nameChangeReasons.length > 0) {
        pendingChanges.name_change_reasons = nameChangeReasons;
      }

      if (user.role === 'admin' && isAdminEdit) {
        const adminUpdates = { ...pendingChanges };
        delete adminUpdates.name_change_reasons;
        return {
          updated: await base44.entities.Vendor.update(vendor.id, adminUpdates),
          changes,
          adminEdit: true
        };
      }

      // Store changes in pending_changes field, don't update main listing yet
      return { 
        updated: await base44.entities.Vendor.update(vendor.id, {
          pending_changes: pendingChanges,
          has_pending_changes: true
        }), 
        changes,
        nameChanged,
        nameChangeReasons
      };
    },
    onSuccess: async ({ updated, changes, nameChanged, nameChangeReasons, adminEdit }) => {
      if (adminEdit) {
        toast.success("Vendor listing updated successfully!");
        queryClient.invalidateQueries(['vendor', vendor.id]);
        navigate(`/AdminVendorDetail?id=${vendor.id}`);
        return;
      }

      const message = nameChanged 
        ? "Your changes, including the name change, have been submitted for admin review!"
        : "Your changes have been submitted for admin review!";
      toast.success(message);
      queryClient.invalidateQueries(['vendor', vendor.id]);

      // Notify admins about the pending changes
      try {
        const adminUsers = await base44.entities.User.filter({ role: 'admin' });
        const changesText = changes.length > 0 ? `Updated fields: ${changes.join(', ')}` : 'Updates submitted';
        const nameChangeInfo = nameChanged 
          ? `\nName change reasons: ${nameChangeReasons.join(', ')}`
          : '';

        // Create notifications
        const notificationPromises = adminUsers.map(admin =>
          base44.entities.Notification.create({
            user_id: admin.id,
            type: 'system',
            title: nameChanged ? 'Vendor Name Change Pending' : 'Vendor Update Pending Approval',
            message: `${vendor.business_name} has submitted changes for review.${nameChangeInfo}`,
            link: `AdminVendors`,
            vendor_id: vendor.id,
            vendor_name: vendor.business_name,
            changes_summary: changes,
            action_by: user.full_name || user.email
          })
        );
        await Promise.all(notificationPromises);

        // Email the admins from the backend
        await base44.functions.invoke("notifyVendorChangesSubmitted", {
          vendorId: vendor.id,
          changes,
          nameChangeReasons
        });
      } catch (error) {
        console.error('Failed to notify admins:', error);
      }
    },
    onError: () => {
      toast.error("Failed to submit changes. Please try again.");
    }
  });

  const handleSubmit = (formData) => {
    updateVendorMutation.mutate(formData);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gold-text" />
      </div>
    );
  }

  return (
    <div className="vendor-editor min-h-screen py-12 px-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
            <Button 
                variant="ghost" 
                onClick={() => navigate(isAdminEdit ? `/AdminVendorDetail?id=${vendor.id}` : createPageUrl("ManageListing"))}
                className="flex items-center gap-2"
            >
                <ArrowLeft className="h-4 w-4" />
                {isAdminEdit ? 'Back to Admin' : 'Back to Dashboard'}
            </Button>
            {vendor && (
                <Button 
                    variant="outline" 
                    onClick={() => navigate(getVendorUrl(vendor))}
                    className="flex items-center gap-2"
                >
                    View Public Listing
                    <ExternalLink className="h-4 w-4" />
                </Button>
            )}
        </div>

        <div className="text-center mb-8">
         <div className="inline-flex items-center justify-center w-16 h-16 rounded-none bg-ink dark:bg-[#F1E8E0] mb-6">
           <Store className="h-8 w-8 text-cream dark:text-[#211B16]" />
         </div>
         <h1 className="font-serif text-4xl text-ink dark:text-[#F1E8E0] mb-2">Edit Vendor Listing</h1>
         <p className="text-[15px] font-light text-[rgba(59,50,43,0.68)] dark:text-[rgba(241,232,224,0.7)]">Update business information, photos, and services</p>
          
          {vendor.status === 'pending' && (
              <div className="mt-4 p-3 bg-yellow-50 text-yellow-800 rounded-lg inline-block text-sm font-medium">
                  Your listing is currently pending approval.
              </div>
          )}
          {vendor.status === 'approved' && !vendor.has_pending_changes && !isAdminEdit && (
              <div className="mt-4 p-3 bg-gold/10 text-ink rounded-lg inline-block text-sm font-medium">
                  Any changes will be submitted for admin review before going live.
              </div>
          )}
          {isAdminEdit && (
              <div className="mt-4 p-3 bg-gold/10 text-ink rounded-lg inline-block text-sm font-medium">
                  Admin edits will be saved directly to this listing.
              </div>
          )}
          {vendor.has_pending_changes && (
              <div className="mt-4 p-3 bg-orange-50 text-orange-800 rounded-lg inline-block text-sm font-medium">
                  You have changes awaiting admin approval, shown below. Your current listing stays live until they're approved.
              </div>
          )}
        </div>

        <VendorForm 
          initialData={formInitialData}
          onSubmit={handleSubmit}
          isSubmitting={updateVendorMutation.isPending}
          submitLabel="Save Changes"
        />
      </div>
    </div>
  );
}