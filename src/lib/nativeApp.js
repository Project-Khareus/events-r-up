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
