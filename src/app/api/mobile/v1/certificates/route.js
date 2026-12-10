import { db } from "@/lib/db";
import { json, mobileUser } from "@/lib/mobile-api";

// GET: every certificate the student has earned, newest first (one taken back by a refund is left out), like the
// website's My certificates. Each has a public page at /certificates/{code} on the website. Returns { certificates }.
export async function GET(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const rows = await db.certificate.findMany({
    where: { userId: who.user.id, revokedAt: null },
    orderBy: { issuedAt: "desc" },
    select: { id: true, code: true, title: true, design: true, studentName: true, courseTitle: true, creatorName: true, issuedAt: true },
  });
  return json({ certificates: rows.map((c) => ({ ...c, path: `/certificates/${c.code}` })) });
}
