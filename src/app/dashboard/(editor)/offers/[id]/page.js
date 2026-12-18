import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { OfferEditor } from "@/components/offers/offer-editor";

export const metadata = { title: "Edit offer" };

export default async function EditOfferPage({ params }) {
  const { id } = await params;
  const { creator } = await requireModule("offers", `/dashboard/offers/${id}`);

  const [offer, courses] = await Promise.all([
    db.offer.findFirst({
      where: { id, creatorId: creator.id },
      include: { items: { orderBy: { position: "asc" }, select: { courseId: true } } },
    }),
    db.course.findMany({
      where: { creatorId: creator.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, status: true },
    }),
  ]);
  if (!offer) notFound();

  return (
    <OfferEditor
      offer={{
        id: offer.id,
        title: offer.title,
        description: offer.description ?? "",
        type: offer.type,
        priceInr: offer.priceInr,
        compareAtPriceInr: offer.compareAtPriceInr,
        slug: offer.slug,
        successMessage: offer.successMessage ?? "",
        redirectUrl: offer.redirectUrl ?? "",
        redirectDelaySec: offer.redirectDelaySec ?? 0,
        buttonText: offer.buttonText ?? "",
        buttonUrl: offer.buttonUrl ?? "",
        buttonHidden: offer.buttonHidden,
        customFields: Array.isArray(offer.customFields) ? offer.customFields : [],
        customScript: offer.customScript ?? "",
        coverUrl: offer.coverUrl,
        status: offer.status,
        courseIds: offer.items.map((i) => i.courseId),
      }}
      creatorName={creator.displayName}
      creatorSlug={creator.slug}
      courses={courses}
    />
  );
}
