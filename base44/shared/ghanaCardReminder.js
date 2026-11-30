// "Verify your Ghana Card" reminder for approved listings that aren't verified yet.
// Sent when an admin approves an unverified listing, and used for one-off nudges.
// The link opens the Didit check for that listing straight away (ManageListing?verify=<id>).

import { escapeHtml, SITE_URL } from './emailLayout.js';

const GOLD = '#8a6522';
const INK = '#3b322b';
const LOGO = 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/69224d81efa2f499554b5019/7f8180ec6_khareus.png';

export function needsGhanaCardReminder(vendor) {
  return !!vendor
    && vendor.status === 'approved'
    && (vendor.country || 'GH') === 'GH'
    && vendor.ghana_card_status !== 'verified';
}

export function verifyUrl(vendorId) {
  return `${SITE_URL}/ManageListing?verify=${encodeURIComponent(vendorId)}`;
}

function firstName(fullName) {
  const first = String(fullName || '').trim().split(/\s+/)[0];
  return first || 'there';
}

// Same wording and look as the GhanaCardNudge email template, as inline-styled HTML.
export function ghanaCardReminderEmail({ name, businessName, vendorId }) {
  const listing = escapeHtml(businessName || 'your listing');
  const p = `margin: 0 0 14px; color: ${INK}; font-size: 15px; line-height: 1.6;`;
  const html = `
<div style="background:#ffffff; padding:28px 12px; font-family: Jost, Helvetica, Arial, sans-serif;">
  <div style="max-width:600px; margin:0 auto; background:#fcf8f4;">
    <div style="background:${GOLD}; padding:24px 36px; text-align:center;">
      <img src="${LOGO}" alt="Khareus" width="40" style="display:block; margin:0 auto 12px; width:40px;" />
      <div style="color:#ffffff; font-size:12px; letter-spacing:4px; font-weight:700;">KHAREUS</div>
    </div>
    <div style="padding:40px 36px 8px;">
      <div style="font-family:'Cormorant Garamond', Georgia, serif; font-weight:700; font-size:30px; line-height:1.2; color:${INK}; margin:0 0 14px;">Get the verified badge on your listing.</div>
      <p style="${p}">Hi ${escapeHtml(firstName(name))},</p>
      <p style="${p}">Your listing <strong>${listing}</strong> is live on Khareus, but your Ghana Card isn't verified yet. Verified listings show a badge that helps customers book with confidence.</p>
    </div>
    <div style="padding:10px 36px 28px;">
      <div style="background:#f3ece3; padding:16px 20px;">
        <div style="font-size:11px; letter-spacing:2px; text-transform:uppercase; font-weight:700; color:${GOLD};">It takes about 2 minutes</div>
        <p style="margin:8px 0 0; color:${INK}; font-size:15px; line-height:1.6;">Have your Ghana Card ready. You'll photograph both sides and take a quick selfie. The check is handled securely by Didit, and your card details are never shown publicly.</p>
      </div>
    </div>
    <div style="padding:0 36px 16px;">
      <a href="${verifyUrl(vendorId)}" style="display:inline-block; background:${GOLD}; color:#ffffff; text-decoration:none; font-size:15px; font-weight:700; padding:14px 28px;">Verify my Ghana Card</a>
    </div>
    <div style="padding:0 36px 40px;">
      <p style="margin:0; color:${INK}; font-size:13px; line-height:1.6;">The button opens the check straight away. If you're asked to sign in, use the account you list with and it will carry on from there.</p>
      <p style="margin:14px 0 0; color:${INK}; font-size:15px;">The Khareus team</p>
    </div>
    <div style="background:${GOLD}; padding:26px 36px 30px; text-align:center; font-family:'Cormorant Garamond', Georgia, serif; font-weight:700; font-size:17px; color:#ffffff;">Khareus</div>
  </div>
</div>`;
  return { subject: 'Get the verified badge on your Khareus listing', html };
}

// Emails the listing's owner (the account they sign in with) if the listing still needs
// verifying and hasn't been reminded yet. `db` must be a service-role client.
// Returns { sent, reason }.
export async function sendGhanaCardReminder(db, vendorId, { force = false } = {}) {
  const vendor = await db.entities.Vendor.get(vendorId).catch(() => null);
  if (!needsGhanaCardReminder(vendor)) return { sent: false, reason: 'not_needed' };
  if (vendor.ghana_card_reminder_sent_at && !force) return { sent: false, reason: 'already_sent' };

  const owner = vendor.user_id ? await db.entities.User.get(vendor.user_id).catch(() => null) : null;
  const to = owner?.email || vendor.contact_email;
  if (!to) return { sent: false, reason: 'no_email' };

  const { subject, html } = ghanaCardReminderEmail({ name: owner?.full_name, businessName: vendor.business_name, vendorId: vendor.id });
  await db.integrations.Core.SendEmail({ to, from_name: 'Khareus', subject, body: html });
  await db.entities.Vendor.update(vendor.id, { ghana_card_reminder_sent_at: new Date().toISOString() });
  return { sent: true, reason: null };
}
