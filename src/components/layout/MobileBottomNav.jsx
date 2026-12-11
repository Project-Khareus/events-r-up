import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Bell, CalendarPlus, Heart, Home, Plus, Store, User } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { createPageUrl } from "../../utils";

// Home · My Picks · ( + ) · Notifications · Account
// The centre button opens "Host an event / List your business". Search lives in the
// homepage hero, so it no longer has a tab (it used to point at the homepage too,
// which lit up two tabs at once).
const LEFT = [
  { name: "Home", icon: Home, page: "VendorMarketplace" },
  { name: "My Picks", icon: Heart, page: "MyPicks" },
];
const RIGHT = [
  { name: "Notifications", icon: Bell, page: "Notifications", badge: true },
  // "Account" rather than "Profile": vendors looked here for their listing, and the page
  // now holds both their business and their own planning.
  { name: "Account", icon: User, page: "MyProfile" },
];

function NavTab({ item, active, unread }) {
  const Icon = item.icon;
  return (
    <Link
      to={createPageUrl(item.page)}
      aria-label={unread ? `${item.name}, ${unread} unread` : item.name}
      aria-current={active ? "page" : undefined}
      className="relative flex min-h-[48px] flex-1 flex-col items-center justify-center gap-1 pt-2 no-underline transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-dark"
    >
      <span className="relative">
        <Icon
          strokeWidth={active ? 1.9 : 1.5}
          className={`h-[22px] w-[22px] transition-colors ${active ? "text-gold-dark" : "text-[rgba(248,241,235,0.72)]"}`}
        />
        {unread > 0 && (
          <span className="absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#2A231D] bg-kente-red" />
        )}
      </span>
      <span className={`text-[10.5px] tracking-[0.02em] ${active ? "text-gold-dark" : "text-[rgba(248,241,235,0.72)]"}`}>
        {item.name}
      </span>
    </Link>
  );
}

export default function MobileBottomNav() {
  const { pathname } = useLocation();
  const [sheetOpen, setSheetOpen] = useState(false);

  // Same queries (and cache) as the top bar, so the unread dot always agrees with the bell.
  const { data: user } = useQuery({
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
    retry: false,
  });
  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      return await base44.entities.Notification.list("-created_date", 10);
    },
    enabled: !!user?.id,
    staleTime: 60000,
    refetchInterval: 300000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const unread = notifications.filter((n) => !n.is_read).length;

  // Page links are lowercase (createPageUrl), so compare without case.
  const current = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  const isActive = (item) => {
    if (item.page === "VendorMarketplace") return current === "/" || current === createPageUrl("VendorMarketplace");
    return current === createPageUrl(item.page);
  };

  const choices = [
    {
      icon: CalendarPlus,
      title: "Host an event",
      body: "Put your launch, programme or concert on Public Events.",
      page: "CreateEvent",
    },
    {
      icon: Store,
      title: "List your business",
      body: "Get in front of families planning from Ghana and abroad.",
      page: "VendorSignup",
    },
  ];

  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-50 bg-[#2A231D]/[0.97] shadow-[0_-10px_30px_-12px_rgba(0,0,0,0.45)] backdrop-blur-sm md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="kente-band kente-band-thin" />
        <div className="flex h-16 items-stretch px-1">
          {LEFT.map((item) => (
            <NavTab key={item.name} item={item} active={isActive(item)} />
          ))}

          <div className="flex flex-1 items-start justify-center">
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-label="Host an event or list your business"
              aria-haspopup="dialog"
              className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full border-4 border-[#2A231D] bg-gold text-ink shadow-[0_8px_20px_-6px_rgba(0,0,0,0.55)] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
            >
              <Plus className="h-6 w-6" strokeWidth={2} />
            </button>
          </div>

          {RIGHT.map((item) => (
            <NavTab key={item.name} item={item} active={isActive(item)} unread={item.badge ? unread : 0} />
          ))}
        </div>
      </nav>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="bottom"
          className="rounded-none border-t-0 bg-cream p-0 dark:bg-[#2A231D]"
          style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 20px)" }}
        >
          <div className="kente-band kente-band-thin" />
          <div className="px-5 pt-6">
            <SheetTitle className="font-serif text-[30px] font-medium leading-none text-ink dark:text-[#F1E8E0]">
              Join <em className="italic text-gold-text dark:text-gold-dark">Khareus</em>
            </SheetTitle>
            <SheetDescription className="mt-2 text-[14px] font-light text-[rgba(59,50,43,0.7)] dark:text-[rgba(241,232,224,0.7)]">
              Both are free to list.
            </SheetDescription>
            <ul className="mt-5 space-y-3">
              {choices.map(({ icon: Icon, title, body, page }) => (
                <li key={title}>
                  <Link
                    to={createPageUrl(page)}
                    onClick={() => setSheetOpen(false)}
                    className="group flex items-center gap-4 border border-[rgba(59,50,43,0.18)] bg-linen p-4 transition-colors active:bg-[#EFE4D8] dark:border-[rgba(241,232,224,0.16)] dark:bg-[#211B16]"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2A231D] text-gold-dark">
                      <Icon className="h-5 w-5" strokeWidth={1.6} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-serif text-[21px] font-medium leading-tight text-ink dark:text-[#F1E8E0]">{title}</span>
                      <span className="mt-0.5 block text-[13px] font-light leading-snug text-[rgba(59,50,43,0.7)] dark:text-[rgba(241,232,224,0.7)]">{body}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-gold-text transition-transform group-hover:translate-x-0.5 dark:text-gold-dark" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
