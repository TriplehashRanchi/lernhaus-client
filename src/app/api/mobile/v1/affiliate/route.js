import { affiliatePage } from "@/lib/affiliates";
import { json, mobileUser } from "@/lib/mobile-api";

// GET: the student's affiliate page, one block for each coach they promote (the same as the website's Affiliate
// page): figures, links, sales, payments and where they are paid. Amounts are in paise; a link is a path on the
// website. The bank account comes back as its last four digits only. Returns { blocks }.
export async function GET(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  return json({ blocks: await affiliatePage(who.user.id) });
}
