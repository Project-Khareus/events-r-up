import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { secrets } from 'base44:runtime';
import { checkRateLimit, requestIp } from '../../shared/rateLimit.js';
import { CATEGORY_LABELS, matchCategories, matchLocation, vendorUrl } from '../../shared/vendorMatch.js';

const APP_CONTEXT = `You are a helpful support assistant for Khareus, an event vendor marketplace platform based in Ghana. Help only with using Khareus: finding vendors, vendor listings, bookings, messages, reviews, favorites, events, blog, notifications, settings, and vendor administration. Be concise, friendly, and helpful. If you cannot resolve an issue, say: "I can't fully sort this out myself. Would you like me to ask an admin to join this chat?" Do not make up features. Never name, describe or recommend a specific vendor business yourself — you have no reliable way to know which ones are real or still listed. If asked to find a type of vendor, tell the user to ask by naming the kind of vendor (e.g. "photographers in Accra"), since that is handled separately from you by looking up real listings.`;

// A vendor-category word (see shared/vendorMatch.js) always short-circuits straight to a
// real-listing lookup further down, before any of this free-form AI reply code runs, so
// the instruction above about never naming vendors only has to cover the cases that
// lookup doesn't catch.

const escapeHtml = (value) => String(value || '').replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));

// This is called by anyone, signed in or not, so without a limit a script could trigger
// unlimited metered AI replies or admin-notification emails for free. The numbers below
// are well above anything a real conversation reaches (the frontend itself only offers
// the escalate button after 5 user messages, and a person escalates once per chat).
const MESSAGE_LIMIT = { max: 20, windowMs: 10 * 60 * 1000 };
const ESCALATE_LIMIT = { max: 3, windowMs: 60 * 60 * 1000 };
const RATE_LIMITED_REPLY = "I'm getting a lot of messages right now. Please wait a few minutes and try again, or use the Messages section.";

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const { message, history = [], notifyAdmin, sessionId } = body;
    const isAuthenticated = await base44.auth.isAuthenticated();
    const user = isAuthenticated ? await base44.auth.me() : null;
    const callerKey = user ? `user:${user.id}` : `ip:${requestIp(req)}`;

    if (notifyAdmin) {
      const escalateLimit = await checkRateLimit(base44.asServiceRole, { key: `supportChat:escalate:${callerKey}`, ...ESCALATE_LIMIT });
      if (!escalateLimit.allowed) {
        return Response.json({ error: 'Too many requests. Please try again later.' }, { status: 429, headers: { 'Retry-After': String(escalateLimit.retryAfterSeconds) } });
      }
      const number = (secrets.get('SUPPORT_WHATSAPP_NUMBER') || '').replace(/\D/g, '');
      const userName = user ? (user.full_name || user.email) : 'Guest';
      const chatSummary = history.slice(-5).map((item) => `${item.role}: ${String(item.content || '').slice(0, 300)}`).join('\n').slice(0, 1200);
      const whatsappText = `Hello Khareus Support, I need help with my support request.\n\nUser: ${userName}\nSession: ${sessionId || 'N/A'}\n\nRecent chat:\n${chatSummary || 'No chat history available'}`.slice(0, 1800);
      const whatsappUrl = number ? `https://wa.me/${number}?text=${encodeURIComponent(whatsappText)}` : null;
      const admins = (await base44.asServiceRole.entities.User.list()).filter((admin) => admin.role === 'admin');

      await Promise.all(admins.map(async (admin) => {
        await base44.asServiceRole.entities.Notification.create({
          user_id: admin.id,
          type: 'system',
          title: 'Support Chat Escalation',
          message: `A user (${userName}) needs support assistance.${whatsappUrl ? ' Continue the conversation on WhatsApp.' : ''}`,
          link: whatsappUrl || '/Messages',
          is_read: false,
          action_type: 'requested_changes'
        });

        if (admin.email) {
          const whatsappButton = whatsappUrl
            ? `<p><a href="${whatsappUrl}" style="display:inline-block;background:#3B322B;color:#F8F1EB;padding:12px 18px;text-decoration:none;border:1px solid #A97E2E">Continue on WhatsApp</a></p>`
            : '<p>Please check the Messages section to assist this user.</p>';
          await base44.asServiceRole.integrations.Core.SendEmail({
            to: admin.email,
            from_name: 'Khareus Support',
            subject: `Support Escalation from ${userName}`,
            html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#3B322B"><h2>Support Chat Escalation</h2><p><strong>User:</strong> ${escapeHtml(userName)}</p><p><strong>Session:</strong> ${escapeHtml(sessionId || 'N/A')}</p><h3>Recent chat</h3><div style="background:#F8F1EB;border:1px solid #A97E2E;padding:12px;font-size:14px;white-space:pre-wrap">${escapeHtml(chatSummary || 'No history available')}</div>${whatsappButton}</div>`
          });
        }
      }));

      return Response.json({ escalated: true, whatsappUrl });
    }

    const messageLimit = await checkRateLimit(base44.asServiceRole, { key: `supportChat:msg:${callerKey}`, ...MESSAGE_LIMIT });
    if (!messageLimit.allowed) {
      // A 200 here (not 429) so the chat shows this specific, friendly reply instead of
      // the frontend's generic "Something went wrong" catch-all for a failed request.
      return Response.json({ reply: RATE_LIMITED_REPLY }, { status: 200, headers: { 'Retry-After': String(messageLimit.retryAfterSeconds) } });
    }

    // "Find me a photographer" style questions are answered from real approved listings,
    // not the AI, so Kharis can never recommend a vendor that doesn't exist (or isn't
    // approved). This also means it costs nothing to answer — no LLM call at all.
    const matchedCategories = matchCategories(message);
    if (matchedCategories.length) {
      const place = matchLocation(message);
      const approved = await base44.asServiceRole.entities.Vendor.filter({ status: 'approved' }, { limit: 500 }).catch(() => []);
      const list = Array.isArray(approved) ? approved : approved?.items || [];
      let candidates = list.filter((v) => {
        const cats = Array.isArray(v.category) ? v.category : [v.category].filter(Boolean);
        return cats.some((c) => matchedCategories.includes(c));
      });
      if (place) {
        const narrowed = candidates.filter((v) => {
          const locs = Array.isArray(v.locations) && v.locations.length ? v.locations : [v.location].filter(Boolean);
          return locs.some((l) => String(l).toLowerCase().includes(place.toLowerCase()));
        });
        // Only narrow by place if that leaves something — an empty result should fall
        // through to "we don't have any in <place> yet", not silently ignore the place.
        if (narrowed.length || candidates.length === 0) candidates = narrowed;
      }
      candidates.sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.years_in_business || 0) - (a.years_in_business || 0));
      const top = candidates.slice(0, 5);
      const label = CATEGORY_LABELS[matchedCategories[0]] || 'vendors';

      if (top.length) {
        const vendors = top.map((v) => ({
          id: v.id,
          business_name: v.business_name,
          category: (Array.isArray(v.category) ? v.category : [v.category]).map((c) => CATEGORY_LABELS[c] || c),
          location: (Array.isArray(v.locations) && v.locations[0]) || v.location || '',
          starting_price: Number.isFinite(Number(v.starting_price)) ? Number(v.starting_price) : null,
          price_currency: v.price_currency || 'GHS',
          image_url: v.image_url || v.logo_url || '',
          url: vendorUrl(v),
        }));
        const reply = `I found ${top.length} ${label.toLowerCase()} ${top.length === 1 ? 'listing' : 'listings'} on Khareus${place ? ` in ${place}` : ''}. Tap one below to see their full profile, or ask me to narrow it down by location or budget.`;
        return Response.json({ reply, vendors });
      }

      const reply = `We don't have an approved ${label.toLowerCase()} listing${place ? ` in ${place}` : ''} yet. You can browse every category on the vendors page, or try a nearby area — new vendors join every week.`;
      return Response.json({ reply });
    }

    const userContext = user
      ? `The user is logged in. Name: ${user.full_name || 'Unknown'}, email: ${user.email}, role: ${user.role || 'user'}.`
      : 'The user is not logged in.';
    const conversation = [...history.slice(-10), { role: 'user', content: message }]
      .map((item) => `${item.role}: ${item.content}`)
      .join('\n');
    const reply = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: `${APP_CONTEXT}\n\nUSER CONTEXT:\n${userContext}\n\nCONVERSATION:\n${conversation}\n\nRespond as the Khareus support assistant.`
    });

    return Response.json({ reply });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}