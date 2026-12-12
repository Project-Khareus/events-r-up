// Khareus's iPhone app is a thin shell around this website. The shell adds "KhareusiOS"
// to the browser's user agent so the site can tell it is inside the app.
//
// Inside the app, Khareus is a free companion to the website (App Store guideline 3.1.3(f)):
// no paid plans, prices, checkout or "pay on the website" wording may appear in it.
// Vendors on a paid plan keep using it as normal.

export function isIosApp() {
  return typeof navigator !== "undefined" && /KhareusiOS/.test(navigator.userAgent || "");
}

/** True when paid plans (prices, checkout, upgrade prompts) may be shown. */
export function canShowPaidPlans() {
  return !isIosApp();
}

// ---- Sign-in ---------------------------------------------------------------------------
// Google (and other providers) refuse to sign people in inside an app's web view. In the app,
// the whole Khareus login page therefore runs in Apple's in-app sign-in sheet
// (ASWebAuthenticationSession, the shell's "WebAuth" plugin). The login ends on
// /native-auth.html, which hands the token back as khareus://auth?access_token=…

const CALLBACK_SCHEME = "khareus";

function capacitor() {
  return typeof window !== "undefined" ? window.Capacitor : undefined;
}

/** True when the app can run sign-in in the in-app sign-in sheet. */
export function canUseNativeSignIn() {
  const cap = capacitor();
  return Boolean(isIosApp() && cap?.isPluginAvailable?.("WebAuth") && cap?.nativePromise);
}

/**
 * Opens the Khareus login page in the sign-in sheet. Resolves with the access token, or null
 * if the person closed the sheet. Throws if sign-in failed.
 */
export async function nativeLogin() {
  const done = new URL("/native-auth.html", window.location.origin).href;
  const loginUrl = new URL("/login", window.location.origin);
  loginUrl.searchParams.set("from_url", done);
  let result;
  try {
    result = await capacitor().nativePromise("WebAuth", "start", { url: loginUrl.href, callbackScheme: CALLBACK_SCHEME });
  } catch (err) {
    if (err?.code === "CANCELLED" || /cancel/i.test(err?.message || "")) return null;
    throw err;
  }
  const back = new URL(result.url);
  const token = back.searchParams.get("access_token");
  if (!token) throw new Error("Sign-in didn't finish. Please try again.");
  return token;
}

// ---- Status bar ------------------------------------------------------------------------
// The site runs right up under the iPhone's status bar (time, battery), as Facebook does: the
// menu bar fills that strip, and when it slides away the page scrolls under a see-through
// strip (StatusBarScrim). The site picks the text colour to suit the theme: dark text on
// cream, light text on the dark theme's brown. Re-run whenever the theme changes.

const STATUS_BAR = {
  light: { style: "LIGHT" }, // LIGHT = dark text, for light backgrounds
  dark: { style: "DARK" },   // DARK = light text, for dark backgrounds
};

export function syncStatusBar() {
  const cap = capacitor();
  if (!isIosApp() || !cap?.nativePromise || !cap.isPluginAvailable?.("StatusBar")) return;
  const { style } = document.documentElement.classList.contains("dark") ? STATUS_BAR.dark : STATUS_BAR.light;
  cap.nativePromise("StatusBar", "setOverlaysWebView", { overlay: true }).catch(() => {});
  cap.nativePromise("StatusBar", "setStyle", { style }).catch(() => {});
}

/** Keeps the status bar in step with the light / dark theme for as long as the app is open. */
export function watchStatusBar() {
  if (!isIosApp() || typeof MutationObserver === "undefined") return;
  syncStatusBar();
  new MutationObserver(syncStatusBar).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
}
