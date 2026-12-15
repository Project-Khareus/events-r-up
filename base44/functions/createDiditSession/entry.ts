import { createClientFromRequest } from 'npm:@base44/sdk@0.8.57';
import { readSecret, createDiditSession, attachSessionToVendor } from '../../shared/didit.js';
import { checkRateLimit } from '../../shared/rateLimit.js';

// Starts a Didit hosted verification (Ghana Card + selfie) for the signed-in user.
// The session is tied to the user through vendor_data, so only they can link it later.
// With vendor_id (an existing listing verifying later), the session is attached to that
// listing at once, so the result is recorded even if the vendor leaves mid-way.
//
// Each call creates a real, presumably billed, Didit session, and nothing else here caps
// how many a single signed-in account can start, so this is capped too: a real vendor
// essentially never needs more than a couple of attempts a day.
const SESSION_LIMIT = { max: 5, windowMs: 24 * 60 * 60 * 1000 };

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((error) => (error.status === 401 ? null : Promise.reject(error)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const sessionLimit = await checkRateLimit(base44.asServiceRole, { key: `createDiditSession:user:${user.id}`, ...SESSION_LIMIT });
    if (!sessionLimit.allowed) {
      return Response.json({ error: "You've started several verification attempts today. Please try again later, or contact support if you're stuck." }, { status: 429, headers: { 'Retry-After': String(sessionLimit.retryAfterSeconds) } });
    }

    const apiKey = readSecret('DIDIT_API_KEY');
    const workflowId = readSecret('DIDIT_WORKFLOW_ID');
    if (!apiKey || !workflowId) return Response.json({ error: 'Ghana Card verification is not configured yet' }, { status: 503 });

    const { vendor_id: vendorId } = await req.json().catch(() => ({}));
    let vendor = null;
    if (vendorId) {
      vendor = await base44.asServiceRole.entities.Vendor.get(vendorId).catch(() => null);
      if (!vendor) return Response.json({ error: 'Vendor not found' }, { status: 404 });
      if (vendor.user_id !== user.id) return Response.json({ error: 'Forbidden' }, { status: 403 });
      if (vendor.ghana_card_status === 'verified') return Response.json({ error: 'This listing is already verified' }, { status: 409 });
    }

    const session = await createDiditSession({
      apiKey,
      workflowId,
      vendorData: user.id,
      metadata: { purpose: 'vendor_ghana_card' }
    });
    if (vendor) {
      await attachSessionToVendor(base44.asServiceRole, { vendorId: vendor.id, userId: user.id, sessionId: session.session_id });
    }
    return Response.json({ session_id: session.session_id, url: session.url });
  } catch (error) {
    return Response.json({ error: error.message || 'Could not start verification' }, { status: 502 });
  }
}
