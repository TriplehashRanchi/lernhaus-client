import { requireModule } from "@/lib/auth";
import { db } from "@/lib/db";
import { StorefrontForm } from "@/components/settings/storefront-form";

export const metadata = { title: "Edit storefront" };

export default async function EditStorefrontPage() {
  const { creator } = await requireModule("storefront", "/dashboard/storefront/edit");
  const offers = await db.offer.findMany({
    where: { creatorId: creator.id, status: { in: ["PUBLISHED", "DRAFT"] } },
    orderBy: [{ storefrontPosition: "asc" }, { createdAt: "desc" }],
    select: { id: true, title: true, coverUrl: true, type: true, priceInr: true, compareAtPriceInr: true, status: true, showOnStorefront: true },
  });
  const rows = await db.storefrontSection.findMany({
    where: { creatorId: creator.id },
    orderBy: { position: "asc" },
    include: { items: { orderBy: { position: "asc" }, select: { offerId: true } } },
  });
  const sections = rows.map((r) => ({ id: r.id, kind: r.kind, title: r.title, visible: r.visible, layout: r.layout, offerIds: r.items.map((i) => i.offerId) }));
  return (
    <StorefrontForm
      slug={creator.slug}
      displayName={creator.displayName}
      avatarUrl={creator.avatarUrl}
      coverUrl={creator.coverUrl}
      tagline={creator.tagline}
      bio={creator.bio}
      socialLinks={creator.socialLinks}
      offers={offers}
      sections={sections}
    />
  );
}
