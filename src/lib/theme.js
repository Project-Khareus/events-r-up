// Light / dark appearance. "system" follows the phone or computer setting; "light" and
// "dark" override it. The choice is kept on this device. index.html applies it before the
// page draws, so there's no flash of the wrong colours.
const KEY = "khareus_theme";
const EVENT = "khareus-theme-change";

export const THEME_OPTIONS = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Match my phone" },
];

export function getThemePreference() {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

export function applyTheme(preference = getThemePreference()) {
  const dark = preference === "dark"
    || (preference === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

export function setThemePreference(preference) {
  try {
    if (preference === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, preference);
  } catch { /* storage unavailable: still applies for this visit */ }
  applyTheme(preference);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: preference }));
}

// Keeps the page in step with the saved choice and, on "system", with the device setting.
export function watchTheme() {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const update = () => applyTheme();
  applyTheme();
  mq.addEventListener("change", update);
  window.addEventListener(EVENT, update);
  window.addEventListener("storage", update);
  return () => {
    mq.removeEventListener("change", update);
    window.removeEventListener(EVENT, update);
    window.removeEventListener("storage", update);
  };
}

export const THEME_EVENT = EVENT;
