import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import Stripe from 'npm:stripe@17.5.0';
import { getDiditDecision, linkDecisionToVendor } from '../../shared/didit.js';

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY"));
const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  
  const signature = req.headers.get('stripe-signature');
  const body = await req.text();

  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return Response.json({ error: 'Invalid signature' }, { status: 400 });
  }

  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const metadata = session.metadata;

      // Parse vendor data from metadata
      const { didit_session_id: diditSessionId, ...submittedData } = JSON.parse(metadata.vendor_data);
      const allowedFields = ['country', 'business_name', 'slogan', 'logo_url', 'profile_picture_url', 'years_in_business', 'awards', 'certifications', 'event_type', 'category', 'description', 'location', 'locations', 'starting_price', 'price_currency', 'contact_email', 'contact_phone', 'website', 'instagram', 'facebook', 'twitter', 'tiktok', 'linkedin', 'image_url', 'gallery_images', 'gallery_videos', 'services'];
      const vendorData = Object.fromEntries(allowedFields.filter((key) => Object.hasOwn(submittedData, key)).map((key) => [key, submittedData[key]]));
      const userId = metadata.user_id;
      const subscriptionType = metadata.subscription_type;
      if (!session.subscription || !userId || !['explorer', 'monthly', 'annual'].includes(subscriptionType)) return Response.json({ error: 'Invalid checkout data' }, { status: 400 });
      const existing = await base44.asServiceRole.entities.Vendor.filter({ stripe_subscription_id: session.subscription }, { limit: 1 });
      if (existing.items.length) return Response.json({ received: true });

      // Calculate subscription dates
      const startDate = new Date().toISOString().split('T')[0];
      const endDate = new Date();
      
      if (subscriptionType === 'annual') {
        endDate.setMonth(endDate.getMonth() + 12);
      } else {
        endDate.setMonth(endDate.getMonth() + 1);
      }

      // Create vendor listing after successful payment
      const finalVendorData = {
        ...vendorData,
        user_id: userId,
        subscription_type: subscriptionType,
        subscription_start_date: startDate,
        subscription_end_date: endDate.toISOString().split('T')[0],
        status: 'pending',
        stripe_customer_id: session.customer,
        stripe_subscription_id: session.subscription,
        ghana_card_status: 'pending',
      };

      // Clean up empty fields
      ["contact_email", "website", "instagram", "facebook", "twitter", "tiktok", "linkedin", "image_url"].forEach(key => {
        if (finalVendorData[key] === "") delete finalVendorData[key];
      });

      const newVendor = await base44.asServiceRole.entities.Vendor.create(finalVendorData);

      // Attach the Ghana Card (Didit) verification the vendor did during sign-up
      const diditApiKey = Deno.env.get("DIDIT_API_KEY");
      if (diditSessionId && diditApiKey) {
        try {
          const decision = await getDiditDecision({ apiKey: diditApiKey, sessionId: diditSessionId });
          await linkDecisionToVendor(base44.asServiceRole, { vendorId: newVendor.id, userId, decision });
        } catch (err) {
          console.error("Failed to link Didit verification", err);
        }
      }

      // Notify admin about new vendor submission
      try {
        await base44.asServiceRole.functions.invoke('notifyVendorSubmission', {
          business_name: newVendor.business_name,
          vendor_id: newVendor.id,
          contact_email: newVendor.contact_email
        });
      } catch (err) {
        console.error("Failed to notify admin", err);
      }

      console.log('Vendor created successfully:', newVendor.id);
    }

    return Response.json({ received: true });
  } catch (error) {
    console.error('Webhook processing error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});