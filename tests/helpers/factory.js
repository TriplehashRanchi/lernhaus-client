import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";

// Empties every table between tests (the migrations table is kept).
export async function resetDb() {
  const rows = await db.$queryRawUnsafe(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
  );
  if (rows.length) {
    await db.$executeRawUnsafe(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
  }
}

let n = 0;
const next = () => ++n;

export async function makeUser(email = `student${next()}@example.test`) {
  return db.user.create({ data: { id: randomUUID(), email, name: "Test Student" } });
}

export async function makeCreator() {
  const i = next();
  const user = await db.user.create({ data: { id: randomUUID(), email: `creator${i}@example.test`, name: "Test Creator" } });
  const creator = await db.creator.create({ data: { userId: user.id, slug: `creator-${i}`, displayName: `Creator ${i}` } });
  return { user, creator };
}

// A published offer with `courses` published courses in it, priced in paise.
export async function makeOffer(creator, { priceInr = 149_900, courses = 1 } = {}) {
  const i = next();
  const list = [];
  for (let c = 0; c < courses; c++) {
    list.push(await db.course.create({ data: { creatorId: creator.id, slug: `course-${i}-${c}`, title: `Course ${i}.${c}`, status: "PUBLISHED" } }));
  }
  const offer = await db.offer.create({
    data: {
      creatorId: creator.id,
      slug: `offer-${i}`,
      title: `Offer ${i}`,
      priceInr,
      status: "PUBLISHED",
      items: { create: list.map((course, position) => ({ courseId: course.id, position })) },
    },
  });
  return { offer, courses: list };
}

// An order as checkout leaves it: created, waiting for Razorpay to confirm.
export async function makePendingOrder(offer, { email = `buyer${next()}@example.test`, amountInr = offer.priceInr } = {}) {
  const i = next();
  return db.order.create({
    data: {
      offerId: offer.id,
      buyerName: "Test Buyer",
      buyerEmail: email,
      buyerPhone: "9876543210",
      amountInr,
      status: "CREATED",
      razorpayOrderId: `order_test_${i}`,
    },
  });
}

export const days = (d) => d * 24 * 60 * 60 * 1000;
