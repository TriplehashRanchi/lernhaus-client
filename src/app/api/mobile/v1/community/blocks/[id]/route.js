import { json, mobileUser } from "@/lib/mobile-api";
import { unblockUser } from "@/lib/moderation";

// DELETE: unblocks that person. Returns { ok }.
export async function DELETE(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  await unblockUser({ userId: who.user.id, targetId: id });
  return json({ ok: true });
}
