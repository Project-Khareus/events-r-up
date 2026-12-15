import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  ChevronDown, ChevronUp, MessageCircle, Phone, Mail, Copy, CheckCircle2, ShieldAlert,
  Image as ImageIcon, Film, MapPin, Tag, Clock, Instagram, Facebook, Globe, Loader2, Pencil,
} from "lucide-react";
import { parsePhoneNumbers } from "@/components/utils/whatsapp";
import { getCurrencyByCode, formatPrice } from "@/components/utils/currency";
import { CATEGORY_LABELS, EVENT_TYPE_LABELS } from "@/lib/vendorPendingChanges";

// Follow-ups always link to the public site, whichever address the admin is browsing on.
const SIGNUP_LINK = "https://khareus.com/VendorSignup";
const humanize = (v) => String(v).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

// The four sign-up steps, in the order VendorForm shows them.
export const SIGNUP_STEPS = ["Business details", "Photos", "Contact", "Verification"];

const plainText = (html) =>
  String(html || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

function timeAgo(iso) {
  if (!iso) return null;
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${Math.max(mins, 1)} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

// What's still empty, so a follow-up can name it.
function missingItems(d) {
  const out = [];
  if (!d.image_url) out.push("logo");
  if (!(d.gallery_images || []).length) out.push("photos");
  if (!plainText(d.description)) out.push("description");
  if (!String(d.starting_price || "").trim()) out.push("starting price");
  if (!(d.locations || []).length && !String(d.location || "").trim()) out.push("location");
  if (!String(d.contact_phone || "").trim()) out.push("phone number");
  return out;
}

function verificationState(draft) {
  if ((draft.step || 0) < 3) return null;
  return draft.data?.didit_session_id ? "started" : "not_started";
}

function firstName(owner, draft) {
  const name = String(owner?.full_name || "").trim();
  // Account names are often just the email handle; only use a real-looking first name.
  if (name && /\s/.test(name)) return name.split(/\s+/)[0];
  if (name && !/\d/.test(name) && name.length <= 12) return name;
  return draft.business_name?.trim() || "there";
}

export function followUpMessage(draft, owner) {
  const d = draft.data || {};
  const step = draft.step || 0;
  const business = draft.business_name?.trim() || "your business";
  const link = SIGNUP_LINK;
  let next;
  if (step >= 3) {
    next = verificationState(draft) === "started"
      ? "Your listing is almost ready. You started the Ghana Card check but it didn't finish, so the last step is to complete it with your phone camera."
      : "Your listing is almost ready. The last step is a quick Ghana Card check with your phone camera.";
  } else if (step === 2) {
    next = "You're two steps away: your contact details, then a quick Ghana Card check.";
  } else if (step === 1) {
    next = (d.gallery_images || []).length
      ? "Your photos look great. Next is your contact details, then a quick Ghana Card check."
      : "The next step is adding a few photos of your work, so couples and planners can see what you do.";
  } else {
    next = "You've made a start on your business details. It only takes a few minutes to finish.";
  }
  const email = draft.contact_email || d.contact_email;
  return [
    `Hello ${firstName(owner, draft)}, this is the Khareus team.`,
    `We saw you started listing ${business} on Khareus but haven't finished yet. ${next}`,
    `Everything you entered is saved. Pick up where you left off here: ${link}${email ? ` (sign in with ${email})` : ""}`,
    "If anything got in the way, just reply and we'll help.",
  ].join("\n\n");
}

function Chip({ children }) {
  return <span className="px-2 py-0.5 text-xs rounded-full bg-slate-100 text-slate-700 border border-slate-200">{children}</span>;
}

function Row({ icon: Icon, label, children }) {
  return (
    <div className="flex gap-2 text-sm">
      <Icon className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
      <div className="min-w-0">
        <span className="text-slate-500">{label}: </span>
        <span className="text-slate-800">{children}</span>
      </div>
    </div>
  );
}

export default function UnfinishedSignupCard({ draft, owner }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [phoneInput, setPhoneInput] = useState(draft.follow_up_phone || "");
  const [editingPhone, setEditingPhone] = useState(false);
  const [note, setNote] = useState("");

  const d = draft.data || {};
  const step = Math.min(Math.max(draft.step || 0, 0), 3);
  const email = draft.contact_email || d.contact_email || owner?.email || "";
  const photos = d.gallery_images || [];
  const videos = d.gallery_videos || [];
  const locations = (d.locations || []).length ? d.locations : d.location ? [d.location] : [];
  const missing = missingItems(d);
  const verification = verificationState(draft);
  const description = plainText(d.description);
  const currency = getCurrencyByCode(d.price_currency);

  // Numbers from the form, the account, and any the admin added, deduplicated.
  const phoneSources = [d.contact_phone, owner?.phone_number, draft.follow_up_phone].filter(Boolean).join(" / ");
  const phones = parsePhoneNumbers(phoneSources);
  const waPhone = phones.find((p) => p.whatsapp);
  const message = followUpMessage(draft, owner);

  const save = useMutation({
    mutationFn: (fields) => base44.entities.VendorDraft.update(draft.id, fields),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin_vendor_drafts"] }),
    onError: () => toast.error("Couldn't save that. Please try again."),
  });

  const savePhone = () => {
    const value = phoneInput.trim();
    if (value && !parsePhoneNumbers(value).length) {
      toast.error("That doesn't look like a phone number.");
      return;
    }
    save.mutate({ follow_up_phone: value }, {
      onSuccess: () => { setEditingPhone(false); toast.success(value ? "Number saved" : "Number removed"); },
    });
  };

  const markFollowedUp = (channel) => {
    const log = Array.isArray(draft.follow_ups) ? draft.follow_ups : [];
    save.mutate({
      followed_up_at: new Date().toISOString(),
      follow_ups: [...log, { at: new Date().toISOString(), channel, note: note.trim() }],
    }, { onSuccess: () => { setNote(""); toast.success("Marked as followed up"); } });
  };

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message);
      toast.success("Message copied");
    } catch {
      toast.error("Couldn't copy. Select the text and copy it instead.");
    }
  };

  const mailto = email
    ? `mailto:${email}?subject=${encodeURIComponent(`Finish your Khareus listing${draft.business_name ? ` for ${draft.business_name.trim()}` : ""}`)}&body=${encodeURIComponent(message)}`
    : null;
  const waHref = waPhone ? `https://wa.me/${waPhone.intl}?text=${encodeURIComponent(message)}` : null;
  const lastFollowUp = (draft.follow_ups || []).slice(-1)[0];

  return (
    <Card className="bg-white border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 flex gap-4">
        <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 ring-1 ring-slate-200 shrink-0">
          {d.image_url ? (
            <img src={d.image_url} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-2xl font-serif text-slate-300">
              {(draft.business_name || "?").trim()[0]?.toUpperCase()}
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold text-slate-900 truncate">{draft.business_name?.trim() || "No business name yet"}</p>
              <p className="text-sm text-slate-500 truncate">
                {owner?.full_name ? `${owner.full_name} · ` : ""}{email || "No email yet"}
              </p>
            </div>
            {draft.followed_up_at ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5" /> Followed up {timeAgo(draft.followed_up_at)}
                {lastFollowUp?.channel ? ` by ${lastFollowUp.channel}` : ""}
              </span>
            ) : (
              <span className="text-xs font-medium px-2 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">Not contacted yet</span>
            )}
          </div>

          {/* Progress through the four steps */}
          <div className="mt-3">
            <div className="flex gap-1">
              {SIGNUP_STEPS.map((name, i) => (
                <div key={name} title={name} className={`h-1.5 flex-1 rounded-full ${i < step ? "bg-emerald-500" : i === step ? "bg-amber-400" : "bg-slate-200"}`} />
              ))}
            </div>
            <p className="text-xs text-slate-500 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>Stopped at <strong className="text-slate-700">{SIGNUP_STEPS[step]}</strong> (step {step + 1} of 4)</span>
              {draft.saved_at && (
                <span className="inline-flex items-center gap-1" title={new Date(draft.saved_at).toLocaleString()}>
                  <Clock className="h-3 w-3" /> last worked on {timeAgo(draft.saved_at)}
                </span>
              )}
              {verification === "not_started" && (
                <span className="inline-flex items-center gap-1 text-amber-700"><ShieldAlert className="h-3 w-3" /> Ghana Card check not started</span>
              )}
              {verification === "started" && (
                <span className="inline-flex items-center gap-1 text-amber-700"><ShieldAlert className="h-3 w-3" /> Ghana Card check started, not finished</span>
              )}
            </p>
          </div>

          {/* Follow-up buttons */}
          <div className="flex flex-wrap gap-2 mt-3">
            {waHref && (
              <a href={waHref} target="_blank" rel="noopener noreferrer" onClick={() => !draft.followed_up_at && markFollowedUp("WhatsApp")}>
                <Button size="sm" className="h-8 gap-1.5 text-xs bg-[#25D366] hover:bg-[#1EBE5A] text-white">
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </Button>
              </a>
            )}
            {phones[0] && (
              <a href={`tel:${phones[0].tel}`}>
                <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                  <Phone className="h-3.5 w-3.5" /> Call {phones[0].display}
                </Button>
              </a>
            )}
            {mailto && (
              <a href={mailto} onClick={() => !draft.followed_up_at && markFollowedUp("email")}>
                <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                  <Mail className="h-3.5 w-3.5" /> Email
                </Button>
              </a>
            )}
            <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={copyMessage}>
              <Copy className="h-3.5 w-3.5" /> Copy message
            </Button>
            <Button size="sm" variant="ghost" className="h-8 gap-1 text-xs ml-auto" onClick={() => setOpen((o) => !o)}>
              {open ? <>Less <ChevronUp className="h-3.5 w-3.5" /></> : <>Details <ChevronDown className="h-3.5 w-3.5" /></>}
            </Button>
          </div>

          {!phones.length && !editingPhone && (
            <button type="button" onClick={() => setEditingPhone(true)} className="mt-2 text-xs text-sky-800 underline underline-offset-2">
              No phone number yet. Add one you found (e.g. on Instagram) to WhatsApp them
            </button>
          )}
        </div>
      </div>

      {(editingPhone || (open && draft.follow_up_phone)) && (
        <div className="px-4 pb-3 -mt-1 flex flex-wrap items-center gap-2">
          <Input
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            placeholder="e.g. 024 123 4567"
            className="h-8 max-w-[220px] text-sm"
            inputMode="tel"
          />
          <Button size="sm" className="h-8 text-xs" onClick={savePhone} disabled={save.isPending}>
            {save.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save number"}
          </Button>
          {editingPhone && (
            <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => { setEditingPhone(false); setPhoneInput(draft.follow_up_phone || ""); }}>Cancel</Button>
          )}
          <span className="text-xs text-slate-400">Only admins see this. It isn't added to their listing.</span>
        </div>
      )}

      {open && (
        <div className="border-t border-slate-100 bg-slate-50/60 p-4 grid gap-4 md:grid-cols-2">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">What they've entered</p>
            {d.slogan && <p className="text-sm italic text-slate-600">“{d.slogan.trim()}”</p>}
            {(d.category || []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {d.category.map((c) => <Chip key={c}>{CATEGORY_LABELS[c] || humanize(c)}</Chip>)}
              </div>
            )}
            {(d.event_type || []).length > 0 && (
              <Row icon={Tag} label="Events">{d.event_type.map((e) => EVENT_TYPE_LABELS[e] || humanize(e)).join(", ")}</Row>
            )}
            {locations.length > 0 && <Row icon={MapPin} label="Locations">{locations.join(" · ")}</Row>}
            {String(d.starting_price || "").trim() && (
              <Row icon={Tag} label="Starting price">{Number.isFinite(Number(d.starting_price)) ? formatPrice(Number(d.starting_price), currency || undefined) : d.starting_price}</Row>
            )}
            {d.years_in_business && <Row icon={Clock} label="Years in business">{d.years_in_business}</Row>}
            {(d.services || []).length > 0 && <Row icon={Tag} label="Services">{d.services.join(", ")}</Row>}
            {phones.length > 0 && <Row icon={Phone} label="Phone">{phones.map((p) => p.display).join(", ")}</Row>}
            {(d.instagram || d.facebook || d.tiktok || d.website) && (
              <div className="flex flex-wrap gap-3 text-sm">
                {d.instagram && <a className="inline-flex items-center gap-1 text-sky-800 underline" href={`https://instagram.com/${d.instagram.replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "")}`} target="_blank" rel="noopener noreferrer"><Instagram className="h-3.5 w-3.5" />Instagram</a>}
                {d.tiktok && <a className="inline-flex items-center gap-1 text-sky-800 underline" href={`https://www.tiktok.com/@${d.tiktok.replace(/^@/, "").replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/, "")}`} target="_blank" rel="noopener noreferrer">TikTok</a>}
                {d.facebook && <a className="inline-flex items-center gap-1 text-sky-800 underline" href={/^https?:/.test(d.facebook) ? d.facebook : `https://facebook.com/${d.facebook}`} target="_blank" rel="noopener noreferrer"><Facebook className="h-3.5 w-3.5" />Facebook</a>}
                {d.website && <a className="inline-flex items-center gap-1 text-sky-800 underline" href={/^https?:/.test(d.website) ? d.website : `https://${d.website}`} target="_blank" rel="noopener noreferrer"><Globe className="h-3.5 w-3.5" />Website</a>}
              </div>
            )}
            {description && <p className="text-sm text-slate-700 line-clamp-4">{description}</p>}
            {missing.length > 0 && (
              <p className="text-sm text-amber-800"><strong>Still missing:</strong> {missing.join(", ")}</p>
            )}
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              <ImageIcon className="inline h-3.5 w-3.5 -mt-0.5" /> {photos.length} photo{photos.length === 1 ? "" : "s"}
              {videos.length > 0 && <> · <Film className="inline h-3.5 w-3.5 -mt-0.5" /> {videos.length} video{videos.length === 1 ? "" : "s"}</>}
            </p>
            {photos.length > 0 && (
              <div className="grid grid-cols-4 gap-1.5">
                {photos.slice(0, 8).map((src, i) => (
                  <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="relative block aspect-square rounded-md overflow-hidden bg-slate-200">
                    <img src={src} alt="" loading="lazy" className="w-full h-full object-cover" />
                    {i === 7 && photos.length > 8 && (
                      <span className="absolute inset-0 bg-black/50 text-white text-sm font-semibold flex items-center justify-center">+{photos.length - 8}</span>
                    )}
                  </a>
                ))}
              </div>
            )}

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Follow-up message</p>
              <p className="text-sm text-slate-700 whitespace-pre-line bg-white border border-slate-200 rounded-lg p-3">{message}</p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Follow-up log</p>
              {(draft.follow_ups || []).length === 0 ? (
                <p className="text-sm text-slate-500">No follow-ups recorded yet.</p>
              ) : (
                <ul className="space-y-1">
                  {draft.follow_ups.slice().reverse().map((f, i) => (
                    <li key={i} className="text-sm text-slate-700">
                      <span className="text-slate-500">{new Date(f.at).toLocaleString()}</span>
                      {f.channel ? ` · ${f.channel}` : ""}{f.note ? ` · ${f.note}` : ""}
                    </li>
                  ))}
                </ul>
              )}
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Note (optional), e.g. called, will finish tonight" className="text-sm" />
              <div className="flex flex-wrap gap-2">
                {["WhatsApp", "call", "email"].map((ch) => (
                  <Button key={ch} size="sm" variant="outline" className="h-8 text-xs" disabled={save.isPending} onClick={() => markFollowedUp(ch)}>
                    Log {ch}
                  </Button>
                ))}
                {!editingPhone && phones.length > 0 && (
                  <Button size="sm" variant="ghost" className="h-8 gap-1 text-xs" onClick={() => setEditingPhone(true)}>
                    <Pencil className="h-3.5 w-3.5" /> {draft.follow_up_phone ? "Change" : "Add"} another number
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
