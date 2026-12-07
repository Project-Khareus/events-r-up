// Instagram's publishing API only accepts pictures between 4:5 (portrait) and
// 1.91:1 (landscape). Ordinary 3:4 phone portraits, screenshots and panoramas
// fall outside that, so they are centre-cropped to the nearest allowed shape
// for Instagram only. Facebook keeps the original shape. Oversized files are
// shrunk for both networks (see prepareSocialImages).
import { Image } from 'npm:imagescript@4.0.1';

export function isTrustedImageUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
    return (url.hostname === 'qtrypzzcjebvfcihiynt.supabase.co' && url.pathname.startsWith('/storage/v1/object/public/')) ||
      (url.hostname === 'base44.app' && /^\/api\/apps\/[^/]+\/files\/mp\/public\//.test(url.pathname));
  } catch { return false; }
}

export const IG_MIN_RATIO = 4 / 5;
export const IG_MAX_RATIO = 1.91;

// Reads width/height from the first bytes of a JPEG, PNG, GIF or WebP file.
export function readImageSize(bytes) {
  const b = bytes;
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const view = new DataView(b.buffer, b.byteOffset);
    return { width: view.getUint32(16), height: view.getUint32(20) };
  }
  if (b.length >= 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) {
    return { width: b[6] | (b[7] << 8), height: b[8] | (b[9] << 8) };
  }
  if (b.length >= 30 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) {
    const chunk = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (chunk === 'VP8X') return { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
    if (chunk === 'VP8 ') return { width: (b[26] | (b[27] << 8)) & 0x3fff, height: (b[28] | (b[29] << 8)) & 0x3fff };
    if (chunk === 'VP8L') {
      const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i += 1; continue; }
      const marker = b[i + 1];
      if (marker === 0xff) { i += 1; continue; }
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8] };
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      i += 2 + ((b[i + 2] << 8) | b[i + 3]);
    }
  }
  return null;
}

export function fitsInstagram(size) {
  if (!size || !size.width || !size.height) return true; // unknown: let Instagram decide
  const ratio = size.width / size.height;
  return ratio >= IG_MIN_RATIO - 0.005 && ratio <= IG_MAX_RATIO + 0.005;
}

// Centre crop box that brings an image inside Instagram's allowed range.
export function instagramCropBox(width, height) {
  const ratio = width / height;
  if (ratio < IG_MIN_RATIO) {
    const h = Math.floor(width / IG_MIN_RATIO);
    return { x: 0, y: Math.floor((height - h) / 2), width, height: h };
  }
  if (ratio > IG_MAX_RATIO) {
    const w = Math.floor(height * IG_MAX_RATIO);
    return { x: Math.floor((width - w) / 2), y: 0, width: w, height };
  }
  return null;
}

const MEDIA_HOST = 'media.base44.com';

// base44.app file URLs answer with a redirect to media.base44.com, so one hop
// there is followed; any other redirect is refused.
async function fetchBytes(url, range, timeout = 15000) {
  if (!isTrustedImageUrl(url)) throw new Error('Image must be in trusted public storage');
  const init = { headers: range ? { Range: range } : {}, signal: AbortSignal.timeout(timeout) };
  let response = await fetch(url, { ...init, redirect: 'manual' });
  if (response.status >= 300 && response.status < 400) {
    const next = new URL(response.headers.get('location') || '', url);
    await response.body?.cancel();
    if (next.protocol !== 'https:' || next.hostname !== MEDIA_HOST || next.username || next.password || next.port) {
      throw new Error('Picture redirected to an untrusted location');
    }
    // Base44's edge runtime only accepts 'follow' or 'manual', so refuse further hops by hand
    response = await fetch(next, { ...init, redirect: 'manual' });
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel();
      throw new Error('Picture redirected more than once');
    }
  }
  if (!response.ok) throw new Error(`Could not download picture (${response.status})`);
  return new Uint8Array(await response.arrayBuffer());
}

// Which picture URLs will be cropped for Instagram. Only reads the start of each file.
export async function findInstagramCrops(urls) {
  const checks = await Promise.all(urls.map(async (url) => {
    try {
      return fitsInstagram(readImageSize(await fetchBytes(url, 'bytes=0-131071'))) ? null : url;
    } catch {
      return null;
    }
  }));
  return checks.filter(Boolean);
}

// Facebook turns away pictures over its upload size limit with a bare
// "Invalid parameter", and Instagram's limit is 8 MB. Full-size phone photos
// (often 10-30 MB) are therefore shrunk to SHRUNK_MAX_SIDE before posting.
export const MAX_SOCIAL_BYTES = 4 * 1024 * 1024;
export const SHRUNK_MAX_SIDE = 2048;

// Camera photos of 25+ megapixels take well over 100 MB each once opened, which
// is more than the publishing function is allowed. For pictures above this
// size the media service's ready-made smaller copy is used instead, so the
// full-size file is never opened.
export const MAX_DECODE_PIXELS = 12_000_000;

// The media service's resized copy of a Base44-hosted picture, no larger than
// SHRUNK_MAX_SIDE on its longest side. Null for pictures stored elsewhere.
export function shrunkMediaUrl(value) {
  try {
    const url = new URL(value);
    let appId = null;
    let file = null;
    if (url.hostname === 'base44.app') {
      const match = url.pathname.match(/^\/api\/apps\/([^/]+)\/files\/mp\/public\/([^/]+)\/([^/]+)$/);
      if (match) { appId = match[2]; file = match[3]; }
    } else if (url.hostname === MEDIA_HOST) {
      const match = url.pathname.match(/^\/images\/public\/([^/]+)\/([^/]+)$/);
      if (match) { appId = match[1]; file = match[2]; }
    }
    if (!appId || !file || !/\.(jpe?g|png|webp)$/i.test(file)) return null;
    const side = SHRUNK_MAX_SIDE;
    return `https://${MEDIA_HOST}/images/public/${appId}/${file}/v1/fit/w_${side},h_${side},q_85/${file}`;
  } catch { return null; }
}

// Downloads a picture straight from the media service, refusing redirects.
async function fetchMediaBytes(url, timeout = 30000) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.hostname !== MEDIA_HOST) throw new Error('Not a media service picture');
  const response = await fetch(parsed, { redirect: 'manual', signal: AbortSignal.timeout(timeout) });
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel();
    throw new Error('Picture redirected unexpectedly');
  }
  if (!response.ok) throw new Error(`Could not download picture (${response.status})`);
  return new Uint8Array(await response.arrayBuffer());
}

async function uploadBytes(base44, bytes, name) {
  const { file_url } = await base44.asServiceRole.integrations.Core.UploadFile({ file: new File([bytes], name, { type: 'image/jpeg' }) });
  return file_url;
}

async function uploadJpeg(base44, image, name) {
  const jpeg = await image.encodeJPEG({ quality: 85 });
  const { file_url } = await base44.asServiceRole.integrations.Core.UploadFile({ file: new File([jpeg], name, { type: 'image/jpeg' }) });
  return file_url;
}

// Returns the picture URLs to post on each network. Pictures that are fine are
// kept as they are; oversized ones are shrunk (very large ones via the media
// service, see MAX_DECODE_PIXELS), and for Instagram, pictures
// outside 4:5 to 1.91:1 are centre-cropped. Each picture is decoded at most
// once and processed one at a time to keep memory low. A picture that cannot
// be prepared is left out of the networks that would reject it.
export async function prepareSocialImages(base44, urls, { facebook = false, instagram = false } = {}) {
  const ready = { facebook: [], instagram: [] };
  const add = (fbUrl, igUrl) => {
    if (facebook && fbUrl) ready.facebook.push(fbUrl);
    if (instagram && igUrl) ready.instagram.push(igUrl);
  };
  for (const url of urls) {
    if (!isTrustedImageUrl(url)) continue;

    // Very large pictures: use the media service's smaller copy, never the original.
    let size = null;
    try { size = readImageSize(await fetchBytes(url, 'bytes=0-131071')); } catch { /* checked again below */ }
    const smallUrl = size && size.width * size.height > MAX_DECODE_PIXELS ? shrunkMediaUrl(url) : null;
    if (smallUrl) {
      try {
        const smallBytes = await fetchMediaBytes(smallUrl);
        const smallSize = readImageSize(smallBytes);
        if (!smallSize || Math.max(smallSize.width, smallSize.height) > SHRUNK_MAX_SIDE) throw new Error('Smaller copy was not smaller');
        const shrunkUrl = await uploadBytes(base44, smallBytes, 'social.jpg');
        let igUrl = shrunkUrl;
        if (instagram && !fitsInstagram(smallSize)) {
          const image = await Image.decode(smallBytes);
          const box = instagramCropBox(image.width, image.height);
          if (box) {
            image.crop(box.x, box.y, box.width, box.height);
            igUrl = await uploadJpeg(base44, image, 'instagram.jpg');
          }
        }
        add(shrunkUrl, igUrl);
      } catch (error) {
        // Opening the full-size original would run out of memory, so leave this picture out
        console.error('Large picture could not be prepared, leaving it out:', url, error?.message);
      }
      continue;
    }

    let bytes;
    try {
      bytes = await fetchBytes(url, null, 30000);
    } catch (error) {
      console.error('Could not download picture, posting it as it is:', url, error?.message);
      add(url, url);
      continue;
    }
    const tooBig = bytes.length > MAX_SOCIAL_BYTES;
    const mayNeedCrop = instagram && !fitsInstagram(readImageSize(bytes));
    if (!tooBig && !mayNeedCrop) { add(url, url); continue; }
    try {
      const image = await Image.decode(bytes);
      bytes = null;
      if (tooBig) {
        const scale = SHRUNK_MAX_SIDE / Math.max(image.width, image.height);
        if (scale < 1) image.resize(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
      }
      // Decoded dimensions honour the photo's rotation, so check the shape again
      const box = instagram ? instagramCropBox(image.width, image.height) : null;
      const shrunkUrl = tooBig && (facebook || !box) ? await uploadJpeg(base44, image, 'social.jpg') : url;
      let igUrl = shrunkUrl;
      if (box) {
        image.crop(box.x, box.y, box.width, box.height);
        igUrl = await uploadJpeg(base44, image, 'instagram.jpg');
      }
      add(shrunkUrl, igUrl);
    } catch (error) {
      console.error('Picture could not be prepared:', url, error?.message);
      // A picture that only needed cropping is still fine for Facebook
      if (!tooBig) add(url, null);
    }
  }
  return ready;
}
