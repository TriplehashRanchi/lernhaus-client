import { connection } from "next/server";
import { db } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";

// Data for the public pages (/c/[slug] and /c/[slug]/[offerSlug]). Every function reads the
// database at request time, so callers wait for `connection()` first (see the pages).

export async function getPublicCreator(slug) {
  return db.creator.findUnique({
    where: { slug },
    select: { id: true, userId: true, slug: true, displayName: true, bio: true, avatarUrl: true },
  });
}

// Published offers for a storefront, newest first.
export async function listPublicOffers(creatorId) {
  return db.offer.findMany({
    where: { creatorId, status: "PUBLISHED" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      coverUrl: true,
      type: true,
      priceInr: true,
      compareAtPriceInr: true,
    },
  });
}

// One offer with the courses it unlocks. Visitors only get PUBLISHED offers; the creator who
// owns the offer can also open a draft or archived one to preview it.
export async function getPublicOffer(creatorId, offerSlug, { isOwner = false } = {}) {
  const offer = await db.offer.findUnique({
    where: { creatorId_slug: { creatorId, slug: offerSlug } },
    include: {
      items: {
        orderBy: { position: "asc" },
        include: {
          course: {
            include: {
              modules: {
                orderBy: { position: "asc" },
                include: {
                  lessons: {
                    orderBy: { position: "asc" },
                    select: { id: true, title: true, type: true, isFreePreview: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!offer) return null;
  if (offer.status !== "PUBLISHED" && !isOwner) return null;
  // Buyers only see published courses; the owner previewing sees everything.
  const items = isOwner ? offer.items : offer.items.filter((i) => i.course.status === "PUBLISHED");
  return { ...offer, items };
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
