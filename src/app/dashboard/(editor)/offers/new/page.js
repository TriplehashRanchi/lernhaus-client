import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { OfferEditor } from "@/components/offers/offer-editor";

export const metadata = { title: "Create offer" };

export default async function NewOfferPage() {
  const { creator } = await requireModule("offers", "/dashboard/offers/new");
  const courses = await db.course.findMany({
    where: { creatorId: creator.id, status: { not: "ARCHIVED" } },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, status: true },
  });
  return (
    <OfferEditor
      creatorName={creator.displayName}
      creatorSlug={creator.slug}
      courses={courses}
    />
  );
}
