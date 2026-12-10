import { deletePublicUrls } from "@/lib/r2";
import { richToText } from "@/lib/rich-text";
import { readImage, uploadPublicImage } from "@/lib/storage";
import { fail, json, limited } from "@/lib/mobile-api";

// The app's lesson Q&A: a question or reply comes as plain text and, optionally, one picture as base64 (like the
// profile photo). The checks and the saving are the website's (lib/qna.js).

const MAX_BASE64 = Math.ceil((2 * 1024 * 1024 * 4) / 3) + 16; // a 2 MB picture, as base64

// { empty } when there is no picture, { error }, or the picture ready for uploadPublicImage.
export async function readPicture(base64) {
  if (base64 == null || base64 === "") return { empty: true };
  if (typeof base64 !== "string") return { error: "Use a JPG, PNG or WebP image" };
  if (base64.length > MAX_BASE64) return { error: "Image must be 2 MB or smaller" };
  return readImage(new File([Buffer.from(base64, "base64")], "picture"));
}

// Checks, then uploads the picture, then saves; a picture that ends up unused is deleted again. As the website's
// postQuestion/postReply, with the same limit of 30 posts an hour.
export async function withPicture(request, userId, base64, check, save) {
  const image = await readPicture(base64);
  if (image.error) return fail(image.error, 400, { code: "invalid" });
  const checked = await check(!image.empty);
  if (!checked.ok) return fail(checked.error, 400, { code: "invalid", field: checked.field });
  const slow = await limited(request, "qna", { max: 30, windowSeconds: 60 * 60, by: userId });
  if (slow) return slow;
  let imageUrl = null;
  if (!image.empty) {
    try {
      imageUrl = await uploadPublicImage(userId, image, "question");
    } catch (e) {
      console.error("question picture upload failed", e?.message);
      return fail("Could not upload the picture. Please try again.", 500, { code: "failed" });
    }
  }
  const saved = await save(imageUrl);
  if (!saved.ok) {
    if (imageUrl) await deletePublicUrls([imageUrl]);
    return fail(saved.error, 400, { code: "invalid" });
  }
  return json({ id: saved.id }, 201);
}

// A question's or reply's formatted text as plain text with its line breaks, for the app to show.
export function htmlToLines(html) {
  const marked = String(html ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|h[1-6]|li|div|blockquote)>/gi, "$&\n\n");
  return marked
    .split("\n")
    .map((line) => richToText(line, 100_000))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
