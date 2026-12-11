import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Link, useNavigate } from "react-router-dom";
import { createPageUrl } from "../utils";
import { getVendorUrl } from "../utils/vendorUrl";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  BarChart3, CalendarDays, CalendarPlus, Camera, ChevronRight, Eye, Heart, HelpCircle, Inbox,
  Loader2, LogOut, MessageCircle, Pencil, Settings, Smartphone, Store,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import BiometricLogin from "../components/auth/BiometricLogin";
import { THEME_EVENT, THEME_OPTIONS, getThemePreference, setThemePreference } from "@/lib/theme";
import { useQuery, useQueryClient } from "@tanstack/react-query";

const PANEL =
  "bg-linen dark:bg-[#2A231D] border border-[rgba(59,50,43,0.14)] dark:border-[rgba(241,232,224,0.16)] rounded-none";

const ROW =
  "flex items-center gap-3 min-h-[52px] px-4 py-3 text-ink dark:text-[#F1E8E0] no-underline hover:bg-[rgba(169,126,46,0.08)] active:bg-[rgba(169,126,46,0.12)] transition-colors";
const MUTED = "text-[13px] font-light text-[rgba(59,50,43,0.62)] dark:text-[rgba(241,232,224,0.66)]";

const STATUS = {
  approved: { label: "Live", cls: "bg-emerald-600/10 text-emerald-700 dark:text-emerald-400" },
  pending: { label: "Waiting for review", cls: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  rejected: { label: "Needs changes", cls: "bg-red-600/10 text-red-700 dark:text-red-400" },
  suspended: { label: "Paused", cls: "bg-[rgba(59,50,43,0.08)] text-[rgba(59,50,43,0.7)] dark:text-[rgba(241,232,224,0.66)]" },
};

function LinkRow({ to, icon: Icon, label, hint, onClick }) {
  const inner = (
    <>
      <Icon className="h-[18px] w-[18px] shrink-0 text-gold-text dark:text-gold-dark" strokeWidth={1.6} />
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px]">{label}</span>
        {hint && <span className={`block ${MUTED} text-[12.5px]`}>{hint}</span>}
      </span>
      {to && <ChevronRight className="h-4 w-4 shrink-0 text-[rgba(59,50,43,0.35)] dark:text-[rgba(241,232,224,0.4)]" />}
    </>
  );
  if (to) return <Link to={to} className={ROW}>{inner}</Link>;
  return <button type="button" onClick={onClick} className={`${ROW} w-full text-left`}>{inner}</button>;
}

function Section({ title, subtitle, children }) {
  return (
    <section className={PANEL}>
      <div className="px-4 md:px-5 pt-5 pb-3">
        <h2 className="font-medium text-[20px] text-ink dark:text-[#F1E8E0]">{title}</h2>
        {subtitle && <p className={`mt-0.5 ${MUTED}`}>{subtitle}</p>}
      </div>
      <div className="divide-y divide-[rgba(59,50,43,0.1)] dark:divide-[rgba(241,232,224,0.1)] border-t border-[rgba(59,50,43,0.1)] dark:border-[rgba(241,232,224,0.1)]">
        {children}
      </div>
    </section>
  );
}

function AppearancePicker() {
  const [choice, setChoice] = useState(getThemePreference);
  useEffect(() => {
    const sync = () => setChoice(getThemePreference());
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);
  return (
    <div className="px-4 py-3">
      <p id="appearance-label" className="text-[14.5px] text-ink dark:text-[#F1E8E0]">Appearance</p>
      <div role="radiogroup" aria-labelledby="appearance-label" className="mt-2 grid grid-cols-3 border border-[rgba(59,50,43,0.18)] dark:border-[rgba(241,232,224,0.16)]">
        {THEME_OPTIONS.map((option) => {
          const selected = choice === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => { setThemePreference(option.value); setChoice(option.value); }}
              className={`min-h-[44px] px-2 text-[13px] leading-tight transition-colors ${selected ? "bg-ink text-cream dark:bg-[#F1E8E0] dark:text-[#211B16]" : "text-ink dark:text-[#F1E8E0] hover:bg-[rgba(169,126,46,0.08)]"}`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ListingCard({ vendor }) {
  const status = STATUS[vendor.status] || STATUS.pending;
  return (
    <div className="p-4 md:p-5">
      <div className="flex items-center gap-3">
        <div className="h-14 w-14 shrink-0 overflow-hidden bg-[rgba(59,50,43,0.08)] dark:bg-[#211B16] flex items-center justify-center">
          {vendor.image_url
            ? <img src={vendor.image_url} alt="" className="h-full w-full object-cover" />
            : <Store className="h-6 w-6 text-[rgba(59,50,43,0.4)]" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-serif text-[20px] leading-tight text-ink dark:text-[#F1E8E0] truncate">{vendor.business_name || "Your listing"}</p>
          <span className={`mt-1 inline-block px-2 py-0.5 text-[11.5px] font-medium ${status.cls}`}>{status.label}</span>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link
          to={`${createPageUrl("EditVendor")}?id=${vendor.id}`}
          className="flex items-center justify-center gap-2 min-h-[44px] bg-ink dark:bg-[#F1E8E0] text-cream dark:text-[#211B16] text-[13px] font-medium no-underline"
        >
          <Pencil className="h-4 w-4" /> Edit listing
        </Link>
        {vendor.status === "approved" ? (
          <Link
            to={getVendorUrl(vendor)}
            className="flex items-center justify-center gap-2 min-h-[44px] border border-[rgba(59,50,43,0.28)] dark:border-[rgba(241,232,224,0.2)] text-ink dark:text-[#F1E8E0] text-[13px] font-medium no-underline"
          >
            <Eye className="h-4 w-4" /> See it live
          </Link>
        ) : (
          <Link
            to={createPageUrl("ManageListing")}
            className="flex items-center justify-center gap-2 min-h-[44px] border border-[rgba(59,50,43,0.28)] dark:border-[rgba(241,232,224,0.2)] text-ink dark:text-[#F1E8E0] text-[13px] font-medium no-underline"
          >
            <Eye className="h-4 w-4" /> Check status
          </Link>
        )}
      </div>
    </div>
  );
}

export default function MyProfile() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [uploadingCover, setUploadingCover] = useState(false);

  // Same query and cache as the bottom bar. It never redirects by itself: sending people
  // to the login page whenever the check failed is what made this page flash and go white
  // (login bounced them straight back, and round it went). A signed-out visitor now sees a
  // sign-in button instead.
  const { data: user, isLoading } = useQuery({
    queryKey: ["currentUser"],
    queryFn: async () => {
      try {
        const isAuth = await base44.auth.isAuthenticated();
        if (!isAuth) return null;
        return await base44.auth.me();
      } catch {
        return null;
      }
    },
    staleTime: 300000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  // Listings this person owns (same cache as Manage Listing).
  const { data: vendors = [], isLoading: loadingVendors } = useQuery({
    queryKey: ["userVendors", user?.id],
    queryFn: async () => {
      const list = await base44.entities.Vendor.filter({ user_id: user.id }, "-created_date", 100);
      return Array.isArray(list) ? list : list?.items || [];
    },
    enabled: !!user?.id,
  });
  const { data: devices = [] } = useQuery({
    queryKey: ['userDevices', user?.id],
    queryFn: () => base44.entities.UserDevice.filter({ user_id: user.id }),
    enabled: !!user?.id,
  });

  const { data: biometricCreds = [] } = useQuery({
    queryKey: ['biometricCredentials', user?.id],
    queryFn: () => base44.entities.BiometricCredential.filter({ user_id: user.id }),
    enabled: !!user?.id,
  });

  // The top bar and Settings share this cache key and store ONE profile (or null), not a
  // list. This page used to store a list and read [0] from it, so for anyone without a
  // profile record yet it read null[0] and the whole page went white.
  const { data: userProfile = null, refetch: refetchProfile } = useQuery({
    queryKey: ['userProfile', user?.id],
    queryFn: async () => {
      const profiles = await base44.entities.UserProfile.filter({ user_id: user.id });
      return profiles?.[0] || null;
    },
    enabled: !!user?.id,
  });

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      if (userProfile) {
        await base44.entities.UserProfile.update(userProfile.id, { cover_image_url: file_url });
      } else {
        await base44.entities.UserProfile.create({
          user_id: user.id,
          display_name: user.full_name || "User",
          cover_image_url: file_url,
        });
      }
      await refetchProfile();
      toast.success("Cover image updated");
    } catch {
      toast.error("That photo didn't upload. Please try again.");
    } finally {
      setUploadingCover(false);
    }
  };

  const handleLogout = async () => {
    queryClient.removeQueries({ queryKey: ["currentUser"] });
    await base44.auth.logout();
    navigate(createPageUrl("Home"));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-cream dark:bg-[#211B16]">
        <div className="max-w-[1000px] mx-auto px-5 md:px-10 py-8 md:py-12 space-y-6">
          <Skeleton className="h-44 rounded-none" />
          <Skeleton className="h-48 rounded-none" />
          <Skeleton className="h-32 rounded-none" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[70vh] bg-cream dark:bg-[#211B16] flex items-center justify-center px-5 pb-[82px] md:pb-0">
        <div className={`${PANEL} max-w-md w-full text-center p-8`}>
          <h1 className="font-serif text-[28px] text-ink dark:text-[#F1E8E0]">Your account</h1>
          <p className={`mt-2 ${MUTED} text-[14px]`}>
            Sign in to see your bookings, saved vendors and messages, or to manage your business listing.
          </p>
          <button
            onClick={() => base44.auth.redirectToLogin(window.location.href)}
            className="mt-6 w-full min-h-[48px] rounded-none bg-ink dark:bg-[#F1E8E0] text-cream dark:text-[#211B16] text-[13px] font-medium hover:bg-ink-deep transition-colors"
          >
            Sign in
          </button>
          <Link to={createPageUrl("VendorSignup")} className="mt-4 inline-block text-[13px] text-gold-text dark:text-gold-dark">
            List your business (free)
          </Link>
        </div>
      </div>
    );
  }

  const hasListing = vendors.length > 0;
  const bookingsUrl = createPageUrl("Bookings");

  return (
    <div className="min-h-screen bg-cream dark:bg-[#211B16] pb-[82px] md:pb-0">
      <div className="max-w-[1000px] mx-auto px-5 md:px-10 py-8 md:py-12">
        {/* Header */}
        <div className={`${PANEL} overflow-hidden mb-6`}>
          <div className="relative h-24 md:h-28 group bg-ink dark:bg-[#3B322B]">
            {userProfile?.cover_image_url && (
              <img src={userProfile.cover_image_url} alt="Cover" className="w-full h-full object-cover" />
            )}
            <label className="absolute inset-0 flex items-center justify-center cursor-pointer">
              <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} disabled={uploadingCover} />
              <span className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-2 text-cream text-[12px] font-medium bg-[rgba(42,35,29,0.72)] px-4 py-2">
                {uploadingCover ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                {uploadingCover ? "Uploading" : "Change cover"}
              </span>
            </label>
          </div>
          <div className="px-5 md:px-6 pb-5 -mt-10">
            <div className="flex flex-col gap-3">
              <Avatar className="h-20 w-20 md:h-24 md:w-24 border-2 border-cream dark:border-[#2A231D]">
                <AvatarImage src={user.avatar_url} />
                <AvatarFallback className="bg-[rgba(169,126,46,0.12)] text-gold-text dark:text-gold-dark font-medium text-3xl">
                  {user.full_name?.[0] || "U"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <h1 className="font-serif text-[26px] md:text-[32px] leading-tight text-ink dark:text-[#F1E8E0] truncate">{user.full_name || "Your account"}</h1>
                <p className={`${MUTED} truncate`}>{user.email}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Business: shown first for vendors, since that's what they come here for */}
          {hasListing ? (
            <Section
              title={vendors.length > 1 ? "Your businesses" : "Your business"}
              subtitle="What customers see on Khareus"
            >
              {vendors.map((vendor) => <ListingCard key={vendor.id} vendor={vendor} />)}
              <LinkRow to={`${bookingsUrl}?view=business`} icon={Inbox} label="Booking requests" hint="Customers asking to book you" />
              <LinkRow to={createPageUrl("VendorAnalytics")} icon={BarChart3} label="Views and enquiries" />
              <LinkRow to={createPageUrl("ManageListing")} icon={Store} label="All listing tools" hint="Ghana Card check, add another listing" />
            </Section>
          ) : !loadingVendors && (
            <Link
              to={createPageUrl("VendorSignup")}
              className={`${PANEL} flex items-center gap-4 p-4 md:p-5 no-underline hover:bg-[rgba(169,126,46,0.06)] transition-colors`}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2A231D] text-gold-dark">
                <Store className="h-5 w-5" strokeWidth={1.6} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-serif text-[20px] leading-tight text-ink dark:text-[#F1E8E0]">Run an events business?</span>
                <span className={`block ${MUTED}`}>List it free and get in front of families planning events.</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-gold-text dark:text-gold-dark" />
            </Link>
          )}

          {/* Planning: everyone books vendors, vendors included */}
          <Section
            title="Your planning"
            subtitle={hasListing ? "For when you're the one booking other vendors" : "Vendors you've booked, saved and messaged"}
          >
            <LinkRow to={`${bookingsUrl}?view=mine`} icon={CalendarDays} label="My bookings" hint="Requests and quotes you've sent" />
            <LinkRow to={createPageUrl("Messages")} icon={MessageCircle} label="Messages" />
            <LinkRow to={createPageUrl("MyPicks")} icon={Heart} label="My Picks" hint="Vendors you've saved" />
            <LinkRow to={`${createPageUrl("UserProfile")}?userId=${user.id}`} icon={CalendarPlus} label="Events I'm hosting" />
          </Section>

          {/* Account */}
          <Section title="Account">
            <LinkRow to={createPageUrl("Settings")} icon={Settings} label="Edit profile and settings" />
            <AppearancePicker />
            <LinkRow to={`${createPageUrl("UserProfile")}?userId=${user.id}`} icon={Eye} label="See my public profile" />
            <LinkRow to={createPageUrl("HelpCenter")} icon={HelpCircle} label="Help" />
            <LinkRow onClick={handleLogout} icon={LogOut} label="Log out" />
          </Section>

          {/* Biometric */}
          <section id="security" className={`${PANEL} p-5 md:p-7`}>
            <h2 className="font-medium text-[20px] text-ink dark:text-[#F1E8E0] flex items-center gap-2.5">
              <Smartphone className="h-5 w-5 text-gold-text dark:text-gold-dark" />
              Biometric authentication
            </h2>
            <p className="mt-1 text-[13.5px] font-light text-[rgba(59,50,43,0.62)] dark:text-[rgba(241,232,224,0.66)]">
              Enable Face ID or Touch ID for quick and secure login
            </p>
            {biometricCreds.length > 0 ? (
              <div className="mt-5">
                <div className="flex items-center gap-3 p-4 border border-[#A97E2E] bg-[rgba(169,126,46,0.08)] rounded-none">
                  <Smartphone className="h-5 w-5 text-gold-text dark:text-gold-dark shrink-0" />
                  <div>
                    <p className="text-[14px] text-ink dark:text-[#F1E8E0]">Face ID enabled</p>
                    <p className="text-[13px] font-light text-[rgba(59,50,43,0.62)] dark:text-[rgba(241,232,224,0.66)]">
                      {biometricCreds[0].device_name}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-[13px] font-light text-[rgba(59,50,43,0.62)] dark:text-[rgba(241,232,224,0.66)]">
                  You can now use Face ID to quickly log in to your account
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                <p className="text-[13.5px] font-light leading-[1.7] text-[rgba(59,50,43,0.62)] dark:text-[rgba(241,232,224,0.66)]">
                  Secure your account with biometric authentication. Once enabled, you can use Face ID or Touch ID to log in instantly.
                </p>
                <div className="[&_button]:rounded-none [&_button]:min-h-[48px] [&_button]:w-full [&_button]:border-[rgba(59,50,43,0.28)] [&_button]:text-[13px] [&_button]:font-medium">
                  <BiometricLogin />
                </div>
              </div>
            )}
          </section>

          {/* Trusted Devices */}
          <section className={`${PANEL} p-5 md:p-7`}>
            <h2 className="font-medium text-[20px] text-ink dark:text-[#F1E8E0]">Trusted devices</h2>
            <p className="mt-1 text-[13.5px] font-light text-[rgba(59,50,43,0.62)] dark:text-[rgba(241,232,224,0.66)]">
              Devices you've used to access your account
            </p>
            {devices.length === 0 ? (
              <p className="mt-5 text-[13.5px] font-light text-[rgba(59,50,43,0.45)] dark:text-[rgba(241,232,224,0.5)]">
                No devices registered yet
              </p>
            ) : (
              <div className="mt-5 divide-y divide-[rgba(59,50,43,0.14)] dark:divide-[rgba(241,232,224,0.16)] border-t border-[rgba(59,50,43,0.14)] dark:border-[rgba(241,232,224,0.16)]">
                {devices.map((device) => (
                  <div key={device.id} className="flex items-center justify-between gap-3 py-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <Smartphone className="h-5 w-5 text-[rgba(59,50,43,0.45)] dark:text-[rgba(241,232,224,0.5)] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[14px] text-ink dark:text-[#F1E8E0] truncate">{device.device_name}</p>
                        <p className="text-[12.5px] font-light text-[rgba(59,50,43,0.62)] dark:text-[rgba(241,232,224,0.66)]">
                          Last used {new Date(device.last_login).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-light text-[rgba(59,50,43,0.45)] dark:text-[rgba(241,232,224,0.5)] shrink-0">
                      {device.ip_address}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
