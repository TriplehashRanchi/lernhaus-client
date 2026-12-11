import { addReply, checkReply, textToHtml } from "@/lib/qna";
import { mobileUser, readJson } from "@/lib/mobile-api";
import { withPicture } from "@/lib/mobile-qna";

// POST { body? (formatted text, as HTML) or text? (plain), image? (base64) }: a reply to the student's own question (only they and the creator can reply).
// Returns { id }.
export async function POST(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const { body, text, image } = await readJson(request);
  const input = { userId: who.user.id, questionId: String(id ?? ""), body: typeof body === "string" ? body : textToHtml(text) };
  return withPicture(request, who.user.id, image, (hasImage) => checkReply({ ...input, hasImage }), (imageUrl) => addReply({ ...input, imageUrl }));
}
