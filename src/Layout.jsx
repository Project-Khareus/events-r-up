import React, { Suspense, lazy } from "react";
import Navbar from "./components/layout/Navbar";
import MobileBottomNav from "./components/layout/MobileBottomNav";
import DeviceCheck from "./components/auth/DeviceCheck";
import { Toaster } from "@/components/ui/sonner";
import { useLocation } from "react-router-dom";
import PageErrorBoundary from "./components/shared/PageErrorBoundary";
import { watchTheme } from "@/lib/theme";
import { isIosApp } from "@/lib/nativeApp";

// iPhone app only: a see-through strip behind the status bar (time, battery). The page
// scrolls under it, blurred and mostly covered, so the clock stays crisp in both themes.
function StatusBarScrim() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-[60] pointer-events-none bg-[rgba(248,241,235,0.94)] dark:bg-[rgba(33,27,22,0.94)] backdrop-blur-xl"
      style={{ height: "env(safe-area-inset-top)", WebkitBackdropFilter: "blur(24px)" }}
    />
  );
}

const Footer = lazy(() => import("./components/layout/Footer"));
const CookieConsent = lazy(() => import("./components/layout/CookieConsent"));
const SupportChatBot = lazy(() => import("./components/support/SupportChatBot"));

// Light, dark or the device setting, as chosen on the Account page.
function useDarkModeClass() {
  React.useEffect(() => watchTheme(), []);
}

export default function Layout({ children }) {
  useDarkModeClass();
  const { pathname } = useLocation();
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossOrigin="" />
      <DeviceCheck />
      <Navbar />
      {isIosApp() && <StatusBarScrim />}
      <main className="pb-20 md:pb-0 flex-1">
        <PageErrorBoundary key={pathname}>{children}</PageErrorBoundary>
      </main>
      <Suspense fallback={null}>
        <Footer />
      </Suspense>
      <MobileBottomNav />
      <Suspense fallback={null}>
        <CookieConsent />
        <SupportChatBot />
      </Suspense>
      <Toaster />
    </div>
  );
}