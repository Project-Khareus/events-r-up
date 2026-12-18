import { base44 } from "@/api/base44Client";
import { reportUploadFailure } from "@/lib/uploadFailureLog";

// Phone photos are often 4–12 MB, and many Android and iPhone cameras save them as
// HEIC, which most browsers can't display (they show as blank tiles). Every image is
// turned into a reasonably sized JPEG before upload, uploads run a few at a time with
// one retry, and each photo that finishes is kept even if another one fails.

const MAX_EDGE = 2000;
const QUALITY = 0.85;
const CONCURRENCY = 3;

function isHeic(file) {
  return /image\/hei[cf]/i.test(file.type || "") || /\.hei[cf]$/i.test(file.name || "");
}

function jpegName(name) {
  return `${String(name || "photo").replace(/\.[^.]+$/, "") || "photo"}.jpg`;
}

function loadImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("unreadable"));
    };
    img.src = url;
  });
}

async function heicToJpegBlob(file) {
  const { default: heic2any } = await import("heic2any");
  const result = await heic2any({ blob: file, toType: "image/jpeg", quality: QUALITY });
  return Array.isArray(result) ? result[0] : result;
}

/** A JPEG no larger than MAX_EDGE on its longest side. GIFs are left alone so they keep moving. */
export async function prepareImage(file) {
  if (/image\/gif/i.test(file.type || "")) return file;

  let source = file;
  let img;
  try {
    img = await loadImage(file);
  } catch {
    // Most browsers other than Safari can't read HEIC: convert it first.
    if (!isHeic(file)) throw new Error("This file isn't an image we can read.");
    source = await heicToJpegBlob(file);
    img = await loadImage(source);
  }

  const longest = Math.max(img.naturalWidth, img.naturalHeight);
  const scale = longest > MAX_EDGE ? MAX_EDGE / longest : 1;
  const alreadyFine =
    scale === 1 && /image\/(jpeg|png|webp)/i.test(source.type || "") && source.size <= 1.5 * 1024 * 1024;
  if (alreadyFine) return source === file ? file : new File([source], jpegName(file.name), { type: "image/jpeg" });

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  // White behind transparent PNGs, which would otherwise turn black as JPEG.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
  if (!blob) throw new Error("Couldn't prepare this photo.");
  return new File([blob], jpegName(file.name), { type: "image/jpeg", lastModified: Date.now() });
}

async function uploadOnce(file) {
  const { file_url } = await base44.integrations.Core.UploadFile({ file });
  if (!file_url) throw new Error("Upload returned no file.");
  return file_url;
}

// Throws an Error tagged with `stage` ("prepare" or "upload") so a failure can be recorded.
async function uploadImageRaw(file) {
  let prepared;
  try {
    prepared = await prepareImage(file);
  } catch (error) {
    error.stage = "prepare";
    throw error;
  }
  try {
    try {
      return await uploadOnce(prepared);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      return await uploadOnce(prepared);
    }
  } catch (error) {
    error.stage = "upload";
    throw error;
  }
}

/**
 * Prepares and uploads one image, retrying the upload once. Returns its URL.
 * `context` says where it was uploaded from; a failure is recorded under it (UploadFailure).
 */
export async function uploadImage(file, { context } = {}) {
  try {
    return await uploadImageRaw(file);
  } catch (error) {
    reportUploadFailure({ context, stage: error.stage, file, error, batchSize: 1, batchFailed: 1 });
    throw error;
  }
}

/**
 * Uploads several images a few at a time. onUploaded(url, index) runs as each one
 * finishes, so the caller can show it straight away; onProgress(done, total) after
 * each attempt. Resolves to { urls, failed } where failed lists the file names
 * that didn't make it. Every failure is also recorded under `context` (UploadFailure).
 */
export async function uploadImages(files, { onUploaded, onProgress, context } = {}) {
  const list = Array.from(files);
  const urls = new Array(list.length).fill(null);
  const failed = [];
  const failures = [];
  let next = 0;
  let done = 0;

  const worker = async () => {
    while (next < list.length) {
      const index = next++;
      try {
        const url = await uploadImageRaw(list[index]);
        urls[index] = url;
        onUploaded?.(url, index);
      } catch (error) {
        console.error("Image upload failed:", list[index]?.name, error);
        failed.push(list[index]?.name || `Photo ${index + 1}`);
        failures.push({ file: list[index], error });
      }
      done += 1;
      onProgress?.(done, list.length);
    }
  };

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, list.length) }, worker));
  // Recorded once the batch is done, so each row can say how many of the batch failed.
  failures.forEach(({ file, error }) =>
    reportUploadFailure({ context, stage: error.stage, file, error, batchSize: list.length, batchFailed: failures.length }));
  return { urls: urls.filter(Boolean), failed };
}
