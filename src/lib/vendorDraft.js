import { base44 } from "@/api/base44Client";

// An unfinished vendor sign-up is kept in two places:
// - on this device (localStorage), so it works offline and loads instantly
// - in the user's account (VendorDraft), so they can finish on another device
//   and admins can see unfinished sign-ups.
// Whichever was changed last wins when the form opens.
const DATA_KEY = "vendor_form_draft";
const STEP_KEY = "vendor_form_step";
const SAVED_AT_KEY = "vendor_form_draft_saved_at";

// Never stored: the Ghana Card status is re-read from Didit, and these are legacy fields.
const NOT_STORED = ["ghana_card_status", "ghana_card_number", "ghana_card_image_url", "ghana_card_back_image_url", "ghana_card_selfie_url"];

export function cleanDraft(data) {
  const out = { ...data };
  NOT_STORED.forEach((k) => delete out[k]);
  return out;
}

export function readLocalDraft() {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) return null;
    return {
      data: cleanDraft(JSON.parse(raw)),
      step: parseInt(localStorage.getItem(STEP_KEY), 10) || 0,
      savedAt: localStorage.getItem(SAVED_AT_KEY) || null,
    };
  } catch {
    return null;
  }
}

export function writeLocalDraft(data, step, savedAt) {
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(cleanDraft(data)));
    localStorage.setItem(STEP_KEY, String(step));
    if (savedAt) localStorage.setItem(SAVED_AT_KEY, savedAt);
  } catch { /* storage full or blocked */ }
}

export function clearLocalDraft() {
  try {
    localStorage.removeItem(DATA_KEY);
    localStorage.removeItem(STEP_KEY);
    localStorage.removeItem(SAVED_AT_KEY);
  } catch { /* ignore */ }
}

// True once the user has typed something worth keeping.
export function hasContent(data, step) {
  return step > 0 || !!String(data?.business_name || "").trim() || (data?.category?.length || 0) > 0;
}

export async function readAccountDraft(userId) {
  if (!userId) return null;
  try {
    const list = await base44.entities.VendorDraft.filter({ user_id: userId }, "-saved_at", 5);
    const rows = Array.isArray(list) ? list : list?.items || [];
    const latest = rows[0];
    if (!latest?.data) return null;
    return { id: latest.id, data: cleanDraft(latest.data), step: latest.step || 0, savedAt: latest.saved_at || null };
  } catch {
    return null;
  }
}

// Creates or updates the user's one draft; returns its id. Never throws.
export async function saveAccountDraft(userId, draftId, data, step, savedAt) {
  if (!userId) return draftId;
  const record = {
    user_id: userId,
    business_name: data.business_name || "",
    contact_email: data.contact_email || "",
    data: cleanDraft(data),
    step,
    saved_at: savedAt,
  };
  try {
    if (draftId) {
      await base44.entities.VendorDraft.update(draftId, record);
      return draftId;
    }
    const created = await base44.entities.VendorDraft.create(record);
    return created?.id || null;
  } catch (e) {
    console.error("Couldn't save the sign-up draft to the account:", e);
    return draftId;
  }
}

export async function clearAccountDraft(userId) {
  if (!userId) return;
  try {
    const list = await base44.entities.VendorDraft.filter({ user_id: userId });
    const rows = Array.isArray(list) ? list : list?.items || [];
    await Promise.all(rows.map((d) => base44.entities.VendorDraft.delete(d.id).catch(() => {})));
  } catch { /* nothing to clear */ }
}
