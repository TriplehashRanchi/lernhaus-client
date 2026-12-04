import { connection } from "next/server";
import { db } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";

// Data for the public pages (/c/[slug] and /c/[slug]/[offerSlug]). Every function reads the
// database at request time, so callers wait for `connection()` first (see the pages).

export async function getPublicCreator(slug) {
  return db.creator.findUnique({
    where: { slug },
    select: { id: true, userId: true, isDemo: true, slug: true, displayName: true, bio: true, avatarUrl: true, tagline: true, coverUrl: true, socialLinks: true },
  });
}

// The offers on a creator's storefront: published ones the creator chose to list, in the order they set (newest first among equals), with what a card needs.
// With `includeHidden`, the ones switched off for the main list are returned too (a group may still show them).
export async function getStorefrontOffers(creatorId, { includeHidden = false } = {}) {
  return db.offer.findMany({
    where: { creatorId, status: "PUBLISHED", ...(includeHidden ? {} : { showOnStorefront: true }) },
    orderBy: [{ storefrontPosition: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      coverUrl: true,
      type: true,
      priceInr: true,
      compareAtPriceInr: true,
      showOnStorefront: true,
      _count: { select: { items: true } },
    },
  });
}

// One offer for its public page. Visitors only get PUBLISHED offers; the creator who owns the
// offer can also open a draft or archived one to preview it.
export async function getPublicOffer(creatorId, offerSlug, { isOwner = false } = {}) {
  const offer = await db.offer.findUnique({
    where: { creatorId_slug: { creatorId, slug: offerSlug } },
  });
  if (!offer) return null;
  if (offer.status !== "PUBLISHED" && !isOwner) return null;
  return offer;
}

// The rows of a storefront, top to bottom, each with the offers to show. A creator who has not set up rows gets one
// row with every listed offer. The first kind of row (all offers) leaves out offers switched off with showOnStorefront;
// a group shows the published offers it holds either way. Empty rows are left out.
export async function getStorefrontLayout(creatorId) {
  const [everyOffer, rows] = await Promise.all([
    getStorefrontOffers(creatorId, { includeHidden: true }),
    db.storefrontSection.findMany({
      where: { creatorId },
      orderBy: { position: "asc" },
      include: { items: { orderBy: { position: "asc" }, select: { offerId: true } } },
    }),
  ]);
  const offers = everyOffer.filter((o) => o.showOnStorefront);
  const byId = new Map(everyOffer.map((o) => [o.id, o]));
  if (rows.length === 0) return offers.length ? [{ id: "all", title: "Offers", layout: "CARDS", offers }] : [];
  return rows
    .filter((row) => row.visible)
    .map((row) => ({
      id: row.id,
      title: row.title,
      layout: row.layout,
      // A group lists its offers in the order the creator gave it.
      offers: row.kind === "ALL_OFFERS" ? offers : row.items.map((i) => byId.get(i.offerId)).filter(Boolean),
    }))
    .filter((section) => section.offers.length > 0);
}

// Who is looking at the page: used to pre-fill the checkout form and to allow previews.
export async function getViewer(creatorUserId) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { user: null, isOwner: false };
    const row = await db.user.findUnique({
      where: { id: user.id },
      select: { id: true, name: true, email: true, phone: true },
    });
    return { user: row, isOwner: row?.id === creatorUserId };
  } catch {
    return { user: null, isOwner: false };
  }
}

// Every public page does this first: the data and the session are per request.
export async function dynamicRequest() {
  await connection();
}
