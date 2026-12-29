"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { site } from "@/lib/site";
import { createPaymentLink, paymentsConfigured } from "@/lib/razorpay";
import { modeOf } from "@/lib/usage-credit";
import { usagePricing } from "@/lib/usage-rates";

// Gives the owner a Razorpay payment link for the next top-up. If one is already open it is reused, so
// clicking twice never creates two links to pay.
export async function startTopUp() {
  const { creator } = await requireOwner("/dashboard/usage");
  const mode = modeOf(creator);
  if (!paymentsConfigured(mode)) return { error: "Payments are not set up yet." };

  const open = await db.usageCredit.findFirst({ where: { creatorId: creator.id, status: "PENDING" }, orderBy: { createdAt: "desc" } });
  if (open) return { ok: true, url: open.shortUrl };

  const amountInr = Math.round(usagePricing().topUpInr * 100);
  const base = process.env.NEXT_PUBLIC_APP_URL;
  try {
    const link = await createPaymentLink({
      amountInr,
      referenceId: `usage_${creator.id}_${Date.now()}`.slice(0, 40),
      description: `Wallet top-up for ${site.name}`,
      callbackUrl: base ? `${base.replace(/\/$/, "")}/dashboard/usage` : undefined,
      notes: { kind: "usage_credit", creatorId: creator.id },
      mode,
    });
    await db.usageCredit.create({
      data: { creatorId: creator.id, amountInr, paymentLinkId: link.id, shortUrl: link.short_url, testMode: mode === "test" },
    });
    revalidatePath("/dashboard/usage");
    revalidatePath("/dashboard/usage/payments");
    return { ok: true, url: link.short_url };
  } catch (e) {
    console.error("Could not create payment link", e?.error?.description ?? e?.message ?? e);
    return { error: "Could not create the payment link. Please try again." };
  }
}
