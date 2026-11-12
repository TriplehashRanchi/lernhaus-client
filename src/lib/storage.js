const BUCKET = "public-images";
const MAX_BYTES = 2 * 1024 * 1024; // matches the bucket limit

// Detects the real image type from the first bytes, not the client-supplied type.
function sniff(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { type: "image/jpeg", ext: "jpg" };
  }
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { type: "image/png", ext: "png" };
  }
  if (
    buf.length > 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { type: "image/webp", ext: "webp" };
  }
  return null;
}

// Returns { error } or { buffer, type, ext }.
export async function readImage(file) {
  if (!file || typeof file === "string" || file.size === 0) return { empty: true };
  if (file.size > MAX_BYTES) return { error: "Image must be 2 MB or smaller" };
  const buffer = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buffer);
  if (!kind) return { error: "Use a JPG, PNG or WebP image" };
  return { buffer, ...kind };
}

// Uploads into the signed-in user's own folder (enforced by storage policies).
export async function uploadPublicImage(supabase, userId, image, folder) {
  const path = `${userId}/${folder}-${Date.now()}.${image.ext}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, image.buffer, { contentType: image.type, upsert: false });
  if (error) throw error;
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}
