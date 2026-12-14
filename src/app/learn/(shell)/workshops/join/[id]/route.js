import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { canJoinWorkshop, joinState } from "@/lib/workshops";

// "Join workshop": checks that the student may join this session and that it is open, then sends them to the
// meeting. The meeting link itself is never put in the page, so it only works for buyers at the right time.
export async function GET(_request, { params }) {
  const { id } = await params;
  const user = await requireStudent(`/learn/workshops/join/${id}`);
  const occ = await db.workshopOccurrence.findUnique({ where: { id: String(id) }, include: { workshop: { select: { id: true, meetingUrl: true } } } });
  if (!occ || joinState(occ) !== "open" || !(await canJoinWorkshop(user.id, occ.workshop.id))) redirect("/learn/workshops");
  redirect(occ.workshop.meetingUrl);
}
