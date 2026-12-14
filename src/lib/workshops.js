import { db } from "@/lib/db";

export * from "@/lib/workshop-meta";

// ---------------------------------------------------------------- who may join

// The offers this person has bought (paid or free orders that went through).
export async function boughtOfferIds(userId) {
  const orders = await db.order.findMany({ where: { userId, status: "PAID" }, select: { offerId: true }, distinct: ["offerId"] });
  return orders.map((o) => o.offerId);
}

// A Prisma filter for the workshops a buyer of these offers may join: one of the linked offers, and none of
// the excluded ones.
export function workshopsForBuyer(offerIds) {
  return {
    offers: { some: { excluded: false, offerId: { in: offerIds } } },
    NOT: { offers: { some: { excluded: true, offerId: { in: offerIds } } } },
  };
}

export async function canJoinWorkshop(userId, workshopId) {
  const offerIds = await boughtOfferIds(userId);
  if (offerIds.length === 0) return false;
  return (await db.workshop.count({ where: { id: workshopId, ...workshopsForBuyer(offerIds) } })) > 0;
}

// How many people may join a workshop.
export async function attendeeCount(workshop) {
  const included = workshop.offers.filter((o) => !o.excluded).map((o) => o.offerId);
  const excluded = workshop.offers.filter((o) => o.excluded).map((o) => o.offerId);
  if (included.length === 0) return 0;
  const buyers = await db.order.findMany({ where: { status: "PAID", userId: { not: null }, offerId: { in: included } }, select: { userId: true }, distinct: ["userId"] });
  if (excluded.length === 0) return buyers.length;
  const out = await db.order.findMany({
    where: { status: "PAID", userId: { in: buyers.map((b) => b.userId) }, offerId: { in: excluded } },
    select: { userId: true },
    distinct: ["userId"],
  });
  return buyers.length - out.length;
}

// The people who may join a workshop, earliest buyer first: [{ id, name, email, phone, registeredAt }].
// registeredAt is when they first bought one of the linked offers.
export async function workshopRegistrants(workshop) {
  const included = workshop.offers.filter((o) => !o.excluded).map((o) => o.offerId);
  const excluded = workshop.offers.filter((o) => o.excluded).map((o) => o.offerId);
  if (included.length === 0) return [];
  const orders = await db.order.findMany({
    where: { status: "PAID", userId: { not: null }, offerId: { in: included } },
    orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }],
    select: { userId: true, buyerName: true, buyerPhone: true, paidAt: true, createdAt: true, user: { select: { name: true, email: true, phone: true } } },
  });
  const out = excluded.length
    ? new Set(
        (await db.order.findMany({ where: { status: "PAID", userId: { in: [...new Set(orders.map((o) => o.userId))] }, offerId: { in: excluded } }, select: { userId: true } })).map(
          (o) => o.userId
        )
      )
    : new Set();
  const people = new Map();
  for (const o of orders) {
    if (out.has(o.userId) || people.has(o.userId)) continue;
    people.set(o.userId, {
      id: o.userId,
      name: o.user.name || o.buyerName,
      email: o.user.email,
      phone: o.user.phone || o.buyerPhone || "",
      registeredAt: o.paidAt ?? o.createdAt,
    });
  }
  return [...people.values()].sort((a, b) => b.registeredAt - a.registeredAt);
}
