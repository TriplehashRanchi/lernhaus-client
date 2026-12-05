"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { creatorBalance, minPayoutPaise } from "@/lib/payments";
import { destinationLabel } from "@/lib/payout-details";
import { formatInr } from "@/lib/money";
import { rateLimit, waitText } from "@/lib/rate-limit";

const PATH = "/dashboard/earnings";

// Asks for everything that can be withdrawn right now. The amount is reserved straight away (a
// PAYOUT row in the ledger), so it cannot be requested twice. An admin sends the money and marks
// the payout paid, or rejects it, which returns the amount.
export async function requestPayout() {
  // Only the owner withdraws; a team member can see Earnings but not take money out.
  const { creator } = await requireOwner(PATH);
  const gate = await rateLimit({ key: `payout:${creator.id}`, max: 10, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many requests. Please try again in ${waitText(gate.retryAfter)}.` };

  const account = await db.payoutAccount.findUnique({ where: { creatorId: creator.id } });
  if (!account) return { error: "Add your payout details in Settings first." };
  if (account.status !== "VERIFIED") return { error: "Your payout details have to be verified before you can request a payout." };

  try {
    const result = await db.$transaction(
      async (tx) => {
        // Two clicks at once must not both pass the balance check: lock this creator while checking.
        await tx.$queryRaw`SELECT id FROM "Creator" WHERE id = ${creator.id} FOR UPDATE`;
        const balance = await creatorBalance(creator.id, new Date(), tx);
        if (balance.available < minPayoutPaise()) {
          return { error: `The smallest payout is ${formatInr(minPayoutPaise())}. You can withdraw ${formatInr(Math.max(balance.available, 0))} right now.` };
        }
        const payout = await tx.payout.create({
          data: { creatorId: creator.id, amountInr: balance.available, destination: destinationLabel(account) },
        });
        await tx.ledgerEntry.create({
          data: { creatorId: creator.id, type: "PAYOUT", amountInr: -balance.available, payoutId: payout.id, availableAt: new Date(), note: "Payout requested" },
        });
        return { ok: true, amountInr: balance.available };
      },
      { timeout: 15000 }
    );
    if (result.ok) {
      revalidatePath(PATH);
      revalidatePath("/dashboard/settings", "layout");
    }
    return result;
  } catch (e) {
    console.error("requestPayout failed", e);
    return { error: "Could not request the payout. Please try again." };
  }
}
