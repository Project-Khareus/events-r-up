import { useCallback, useEffect, useRef, useState } from "react";
import { ShieldCheck, Clock, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import DiditVerificationDialog from "./DiditVerificationDialog";

// Approved Ghana listings that skipped (or failed) Ghana Card verification can verify
// here at any time. The result is saved to the listing directly: no listing edit and
// no pending-changes review.
export function needsGhanaCardVerification(vendor) {
  return vendor?.status === "approved"
    && (vendor.country || "GH") === "GH"
    && vendor.ghana_card_status !== "verified";
}

const COPY = {
  pending: {
    icon: Clock,
    title: "Ghana Card check pending",
    text: "Your last verification hasn't finished. If it's been a while, verify again.",
    action: "Verify again",
  },
  failed: {
    icon: AlertTriangle,
    title: "Ghana Card not verified",
    text: "Your last attempt didn't pass. Try again to earn the verified badge.",
    action: "Try again",
  },
  none: {
    icon: ShieldCheck,
    title: "Verify your Ghana Card",
    text: "Takes about 2 minutes with your Ghana Card and a selfie. Verified listings earn customers' trust.",
    action: "Verify Ghana Card",
  },
};

// Most unverified listings say "pending" only because they never started, so the
// verification record (if any) decides which message fits.
function bannerState(vendor, verification) {
  if (vendor.ghana_card_status === "failed" || verification?.ghana_card_status === "failed") return "failed";
  const started = !!verification?.didit_session_id && !/^(not started|abandoned|expired)$/i.test(verification.didit_status || "");
  return started ? "pending" : "none";
}

// autoOpen: opened from an email link (ManageListing?verify=...), so start the check straight away
export default function GhanaCardVerifyBanner({ vendor, verification, onVerified, autoOpen = false }) {
  const [open, setOpen] = useState(false);
  const bannerRef = useRef(null);
  useEffect(() => {
    if (!autoOpen) return;
    bannerRef.current?.scrollIntoView?.({ block: "center" });
    setOpen(true);
  }, [autoOpen]);
  const copy = COPY[bannerState(vendor, verification)];
  const Icon = copy.icon;

  // Tell the page only once the dialog closes: refreshing a now-verified listing
  // removes this banner, which would unmount the dialog before the vendor sees the result.
  const outcomeRef = useRef(null);
  const handleResult = useCallback((outcome) => { outcomeRef.current = outcome; }, []);
  const handleOpenChange = useCallback((next) => {
    setOpen(next);
    if (!next && outcomeRef.current) {
      const outcome = outcomeRef.current;
      outcomeRef.current = null;
      onVerified?.(outcome);
    }
  }, [onVerified]);

  return (
    <div
      ref={bannerRef}
      className="mb-3 p-3 rounded-lg border border-gold/30 bg-gold/10 text-xs"
      data-testid="ghana-card-verify-banner"
      data-state={bannerState(vendor, verification)}
    >
      <div className="flex items-start gap-2">
        <Icon className="h-4 w-4 shrink-0 mt-0.5 text-gold-text dark:text-gold-dark" />
        <div className="min-w-0">
          <p className="font-medium text-slate-900 dark:text-slate-100">{copy.title}</p>
          <p className="mt-0.5 text-slate-600 dark:text-slate-400">{copy.text}</p>
        </div>
      </div>
      <Button size="sm" className="mt-2.5 w-full bg-gold hover:bg-gold-text" onClick={() => setOpen(true)}>
        <ShieldCheck className="h-4 w-4 mr-1.5" />
        {copy.action}
      </Button>
      <DiditVerificationDialog
        open={open}
        onOpenChange={handleOpenChange}
        vendorId={vendor.id}
        onResult={handleResult}
      />
    </div>
  );
}
