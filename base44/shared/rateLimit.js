// A simple fixed-window rate limiter backed by the RateLimit entity, for the handful of
// functions that are called by signed-out visitors (or by any signed-in account) with no
// other natural cap on how often they can be called. It isn't meant to be exact under
// heavy concurrency — two requests landing in the same instant can both slip through once
// extra — it only needs to turn "unlimited, free, instant" abuse into "a handful every so
// often", which is enough to make scripting it pointless.
//
// db: pass base44.asServiceRole (the caller has no business reading or writing this entity
// directly — see RateLimit's own admin-only RLS).
// key: identifies what's being limited, e.g. `supportChat:msg:ip:${ip}`. Keep one call site
// per distinct key shape so keys from different limits never collide.
// max / windowMs: how many calls are allowed per window before later ones are refused.
export async function checkRateLimit(db, { key, max, windowMs }) {
  const now = Date.now();
  let existing = [];
  try {
    existing = await db.entities.RateLimit.filter({ key }, { limit: 1 });
  } catch {
    // If the lookup itself fails, fail open: a missed rate limit is better than support
    // chat or verification being unavailable because of a bug in this helper.
    return { allowed: true };
  }
  const row = Array.isArray(existing) ? existing[0] : existing?.items?.[0];

  if (!row) {
    await db.entities.RateLimit.create({ key, window_start: new Date(now).toISOString(), count: 1 }).catch(() => {});
    return { allowed: true };
  }

  const windowStart = new Date(row.window_start).getTime();
  if (!Number.isFinite(windowStart) || now - windowStart > windowMs) {
    await db.entities.RateLimit.update(row.id, { window_start: new Date(now).toISOString(), count: 1 }).catch(() => {});
    return { allowed: true };
  }

  if (row.count >= max) {
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - windowStart)) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  await db.entities.RateLimit.update(row.id, { count: row.count + 1 }).catch(() => {});
  return { allowed: true };
}

// Best-effort caller IP, for limiting anonymous requests. Behind a proxy this is whatever
// the platform sets; it's only used to raise the cost of abuse, not as a security boundary.
export function requestIp(req) {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}
