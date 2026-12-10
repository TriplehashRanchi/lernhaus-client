"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { refundPaid } from "@/lib/refunds";
import { isAcademy } from "@/lib/site";

// An academy is paid straight into its own Razorpay account, so its owner refunds their own orders.
// On the marketplace the platform holds the money and refunds from /admin.
export async function refundOrderAsOwner(orderId) {
  const { creator } = await requireOwner("/dashboard/orders");
  if (!isAcademy()) return { error: "Refunds are handled by the platform." };
  const order = await db.order.findFirst({ where: { id: String(orderId ?? ""), offer: { creatorId: creator.id } } });
  if (!order) return { error: "Order not found." };
  const result = await refundPaid(order, { reason: "Refund by school owner" });
  if (result.ok) revalidatePath("/dashboard", "layout");
  return result;
}
