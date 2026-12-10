import { listPurchases } from "@/lib/purchases";
import { json, mobileUser } from "@/lib/mobile-api";

// GET: the signed-in student's purchase history (see lib/purchases.js). Returns { purchases }.
export async function GET(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  return json({ purchases: await listPurchases(who.user.id) });
}
