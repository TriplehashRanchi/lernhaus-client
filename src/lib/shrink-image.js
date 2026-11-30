// Runs in the browser. The host (Vercel) accepts at most 4.5 MB in one request, and a community post
// sends up to four pictures together, so a large picture is made smaller before it is sent.
export const SENT_IMAGE_BYTES = 950 * 1024;
const MAX_SIDE = 2000;

// Returns the file itself when it is already small enough, otherwise a smaller copy of it.
// Throws when the file cannot be read as a picture.
export async function shrinkImage(file, maxBytes = SENT_IMAGE_BYTES) {
  if (file.size <= maxBytes) return file;
  const picture = await createImageBitmap(file);
  // A JPG stays a JPG. PNG and WebP become WebP, which keeps see-through areas. A browser that
  // cannot write WebP gives back a PNG, and only the size in pixels then brings it down.
  const type = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
  try {
    let scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
    for (let attempt = 0; attempt < 10; attempt++, scale *= 0.8) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(picture.width * scale));
      canvas.height = Math.max(1, Math.round(picture.height * scale));
      canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.85));
      if (blob && blob.size <= maxBytes) {
        const ext = blob.type.split("/")[1].replace("jpeg", "jpg");
        return new File([blob], `${file.name.replace(/\.[^.]*$/, "")}.${ext}`, { type: blob.type });
      }
    }
  } finally {
    picture.close();
  }
  throw new Error("The picture could not be made small enough");
}
