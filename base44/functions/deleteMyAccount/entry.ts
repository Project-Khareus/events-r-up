import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import Stripe from 'npm:stripe@17.5.0';

// Deletes the signed-in person's account and what belongs to it (App Store guideline
// 5.1.1(v): an app that lets people sign up must let them delete the account in the app).
// - Their vendor listings, with everything hanging off them; any paid plan is cancelled
//   at Stripe so it stops charging.
// - Their own records: profile, favourites, follows, bookings, conversations and messages,
//   reviews, events, drafts, devices, notifications, biometric keys.
// - Reports they filed stay for moderation, without their name on them.
// Finally the user record itself.

const LIMIT = 5000;

async function removeWhere(svc, entity: string, query: Record<string, unknown>) {
  const api = svc.entities[entity];
  if (!api) return 0;
  const rows = await api.filter(query, undefined, LIMIT).catch(() => []);
  for (const row of rows) {
    await api.delete(row.id).catch(() => null);
  }
  return rows.length;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.id) {
      return Response.json({ error: 'Sign in first' }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    if (body?.confirm !== 'DELETE') {
      return Response.json({ error: 'Confirmation missing' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const userId = user.id;

    // Vendor listings this person owns.
    const owned = new Map();
    for (const query of [{ user_id: userId }, { created_by_id: userId }]) {
      const rows = await svc.entities.Vendor.filter(query, undefined, LIMIT).catch(() => []);
      for (const row of rows) owned.set(row.id, row);
    }

    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY');
    const stripe = stripeKey ? new Stripe(stripeKey) : null;

    for (const vendor of owned.values()) {
      if (stripe && vendor.stripe_subscription_id) {
        await stripe.subscriptions.cancel(vendor.stripe_subscription_id).catch((err) =>
          console.error('Stripe cancel failed', vendor.id, err?.message)
        );
      }
      const conversations = await svc.entities.Conversation.filter({ vendor_id: vendor.id }, undefined, LIMIT).catch(() => []);
      for (const convo of conversations) {
        await removeWhere(svc, 'Message', { conversation_id: convo.id });
        await svc.entities.Conversation.delete(convo.id).catch(() => null);
      }
      for (const entity of [
        'Booking', 'Favorite', 'Notification', 'ProfileView', 'Review', 'PromoBanner',
        'SocialAnnouncement', 'VendorAnalytics', 'VendorAvailability', 'VendorVerification',
      ]) {
        await removeWhere(svc, entity, { vendor_id: vendor.id });
      }
      await svc.entities.Vendor.delete(vendor.id).catch(() => null);
    }

    // Conversations this person started with vendors, and messages they sent elsewhere.
    const mine = await svc.entities.Conversation.filter({ user_id: userId }, undefined, LIMIT).catch(() => []);
    for (const convo of mine) {
      await removeWhere(svc, 'Message', { conversation_id: convo.id });
      await svc.entities.Conversation.delete(convo.id).catch(() => null);
    }
    await removeWhere(svc, 'Message', { sender_id: userId });

    for (const [entity, query] of [
      ['Booking', { user_id: userId }],
      ['Favorite', { user_id: userId }],
      ['Follow', { follower_id: userId }],
      ['Notification', { user_id: userId }],
      ['ProfileView', { viewer_id: userId }],
      ['Review', { created_by_id: userId }],
      ['EventListing', { user_id: userId }],
      ['EventListing', { created_by_id: userId }],
      ['BlogPost', { user_id: userId }],
      ['BlogPost', { created_by_id: userId }],
      ['VendorDraft', { user_id: userId }],
      ['VendorDraft', { created_by_id: userId }],
      ['VendorVerification', { user_id: userId }],
      ['UserDevice', { user_id: userId }],
      ['UserProfile', { user_id: userId }],
      ['BiometricCredential', { user_id: userId }],
    ] as [string, Record<string, unknown>][]) {
      await removeWhere(svc, entity, query);
    }

    // Reports stay for moderation, without who filed them.
    const reports = await svc.entities.Report.filter({ reporter_id: userId }, undefined, LIMIT).catch(() => []);
    for (const report of reports) {
      await svc.entities.Report.update(report.id, { reporter_id: '', reporter_email: '' }).catch(() => null);
    }

    await svc.entities.User.delete(userId);
    return Response.json({ deleted: true, listings_removed: owned.size });
  } catch (error) {
    console.error('deleteMyAccount failed', error);
    return Response.json({ error: 'Could not delete the account. Try again or contact support.' }, { status: 500 });
  }
});
