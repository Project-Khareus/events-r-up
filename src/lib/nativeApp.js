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
// The page runs right behind the iPhone's status bar (time, battery), as in Facebook. Khareus
// mixes cream and dark sections, so the site looks at what is behind the clock as you scroll
// and switches the text between dark (on light colours) and white (on dark colours and photos).

const LIGHT_TEXT = "DARK";  // Capacitor's DARK style = light text, for dark backgrounds
const DARK_TEXT = "LIGHT";  // Capacitor's LIGHT style = dark text, for light backgrounds

function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function firstColour(css) {
  const m = css && css.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
  return a < 0.5 ? null : [r, g, b];
}

/** How bright the page is at a point: 0 (black) to 1 (white). Photos and video count as dark.
 *  Looks through every layer at that point, top first, past see-through ones. */
function brightnessAt(x, y) {
  for (const el of document.elementsFromPoint(x, y)) {
    if (/^(IMG|VIDEO|CANVAS|IFRAME)$/.test(el.tagName)) return 0.2;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || Number(cs.opacity) < 0.5) continue;
    const colour = firstColour(cs.backgroundColor) || firstColour(cs.backgroundImage);
    if (colour) return luminance(colour);
    if (cs.backgroundImage.includes("url(")) return 0.2;
  }
  return document.documentElement.classList.contains("dark") ? 0 : 1;
}

let lastStyle = null;
let checking = false;
export async function syncStatusBar() {
  const cap = capacitor();
  if (!isIosApp() || !cap?.nativePromise || !cap.isPluginAvailable?.("StatusBar") || checking) return;
  checking = true;
  try {
    // The shell can switch overlay mode back off when its screen appears, so check every time
    // and ask again. Until it is on, the clock sits on the shell's own strip: match that colour.
    const info = await cap.nativePromise("StatusBar", "getInfo").catch(() => null);
    let bright;
    if (info && info.overlays === false) {
      cap.nativePromise("StatusBar", "setOverlaysWebView", { overlay: true }).catch(() => {});
      const hex = /^#?([0-9a-f]{6})/i.exec(info.color || "");
      bright = hex ? luminance([0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16))) : 1;
    } else {
      const y = 22; // the middle of the status bar
      bright = (brightnessAt(40, y) + brightnessAt(window.innerWidth - 40, y)) / 2;
    }
    const style = bright > 0.4 ? DARK_TEXT : LIGHT_TEXT;
    if (style !== lastStyle) {
      lastStyle = style;
      cap.nativePromise("StatusBar", "setStyle", { style }).catch(() => {});
    }
  } finally {
    checking = false;
  }
}

/** Keeps the clock readable for as long as the app is open: on scroll, theme change and page change. */
export function watchStatusBar() {
  if (!isIosApp() || typeof MutationObserver === "undefined") return;
  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; syncStatusBar(); });
  };
  syncStatusBar();
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  new MutationObserver(queue).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  setInterval(queue, 700); // page changes, menus opening, images loading
}

// ---- Diagnostics (temporary) ---------------------------------------------------------------
// In the iPhone app, tapping the "Khareus." wordmark five times within three seconds shows
// what iOS reports about the top of the screen, for fixing the status bar. Not shown in a
// browser. To be removed once the status bar works.

let diagTaps = [];
export function diagnosticsTap() {
  if (!isIosApp()) return;
  const now = Date.now();
  diagTaps = diagTaps.filter((t) => now - t < 3000).concat(now);
  if (diagTaps.length >= 5) { diagTaps = []; showDiagnostics(); }
}

async function showDiagnostics() {
  const cap = capacitor();
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)";
  document.body.appendChild(probe);
  const insets = getComputedStyle(probe);
  const nav = document.querySelector("nav")?.getBoundingClientRect();
  const info = cap?.nativePromise ? await cap.nativePromise("StatusBar", "getInfo").catch((e) => ({ error: String(e?.message || e) })) : null;
  const rows = {
    viewport: document.querySelector('meta[name="viewport"]')?.content,
    "inset top / bottom": `${insets.paddingTop} / ${insets.paddingBottom}`,
    "window / screen": `${innerWidth}x${innerHeight} / ${screen.width}x${screen.height} @${devicePixelRatio}`,
    "visual viewport": window.visualViewport ? `${Math.round(visualViewport.height)} offsetTop ${visualViewport.offsetTop}` : "-",
    "scrollY": Math.round(scrollY),
    "nav top / height": nav ? `${Math.round(nav.top)} / ${Math.round(nav.height)}` : "-",
    capacitor: cap ? `${cap.getPlatform?.()} native=${cap.isNativePlatform?.()}` : "missing",
    "StatusBar plugin": String(cap?.isPluginAvailable?.("StatusBar")),
    "WebAuth plugin": String(cap?.isPluginAvailable?.("WebAuth")),
    "StatusBar info": JSON.stringify(info),
    "clock style set": String(lastStyle),
    "user agent": navigator.userAgent.slice(-60),
  };
  probe.remove();
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;inset:80px 12px auto 12px;z-index:2147483647;background:#fff;color:#111;font:12px/1.45 ui-monospace,Menlo,monospace;padding:14px;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.4);user-select:text;-webkit-user-select:text;word-break:break-all";
  box.innerHTML = "<b>Khareus diagnostics</b> (screenshot this, then tap to close)<br><br>" +
    Object.entries(rows).map(([k, v]) => `<b>${k}:</b> ${String(v).replace(/</g, "&lt;")}`).join("<br>");
  box.addEventListener("click", () => box.remove());
  document.body.appendChild(box);
}
