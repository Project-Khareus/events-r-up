import { base44 } from "@/api/base44Client";

// Best-effort record of photos that failed to prepare or upload, so a listing with one
// photo can be told apart from a listing whose other photos never made it. Never throws
// and never blocks the upload flow: if the record can't be saved (offline, signed out),
// it is dropped.

let cachedUserId;
async function currentUserId() {
  if (cachedUserId !== undefined) return cachedUserId;
  try {
    cachedUserId = (await base44.auth.me())?.id || null;
  } catch {
    cachedUserId = null;
  }
  return cachedUserId;
}

export function reportUploadFailure({ context, stage, file, error, batchSize, batchFailed }) {
  (async () => {
    try {
      const user_id = await currentUserId();
      // The security rule only lets a user write rows under their own id.
      if (!user_id) return;
      await base44.entities.UploadFailure.create({
        user_id,
        context: context || "unknown",
        stage: stage || "upload",
        file_name: String(file?.name || "").slice(0, 200),
        file_type: file?.type || "",
        file_size: typeof file?.size === "number" ? file.size : undefined,
        batch_size: batchSize,
        batch_failed: batchFailed,
        error_message: String(error?.message || error || "").slice(0, 500),
        online: typeof navigator !== "undefined" ? navigator.onLine : undefined,
        user_agent: typeof navigator !== "undefined" ? String(navigator.userAgent || "").slice(0, 300) : undefined,
      });
    } catch {
      // Logging must never get in the vendor's way.
    }
  })();
}
