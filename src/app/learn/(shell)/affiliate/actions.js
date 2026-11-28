"use server";

import { revalidatePath } from "next/cache";
import { requireLearner } from "@/lib/auth";
import { savePaymentDetails } from "@/lib/affiliates";
import { rateLimit } from "@/lib/rate-limit";

// Where this affiliate wants to be paid. Only their own record can be changed.
export async function savePayment(affiliateId, details) {
  const user = await requireLearner("/learn/affiliate");
  const gate = await rateLimit({ key: `affiliate-pay:${user.id}`, max: 20, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: "Too many changes. Try again later." };
  const res = await savePaymentDetails(user.id, String(affiliateId ?? ""), details);
  if (res.ok) revalidatePath("/learn/affiliate");
  return res;
}
