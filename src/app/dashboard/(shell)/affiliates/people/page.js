import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { AffiliatePeople } from "@/components/affiliates/people";

export const metadata = { title: "All affiliates" };

export default async function AffiliatePeoplePage() {
  const { creator } = await requireModule("affiliates", "/dashboard/affiliates/people");
  const [rows, offers] = await Promise.all([
    db.affiliate.findMany({ where: { creatorId: creator.id }, orderBy: { invitedAt: "desc" }, include: { user: { select: { name: true, email: true } } } }),
    db.offer.findMany({ where: { creatorId: creator.id, status: "PUBLISHED", type: { not: "FREE" }, affiliatePercent: { not: null } }, orderBy: { createdAt: "desc" }, select: { id: true, title: true, slug: true } }),
  ]);
  const people = rows.map((a) => ({ id: a.id, name: a.user.name || a.user.email.split("@")[0], email: a.user.email, code: a.code, status: a.status, invitedAt: a.invitedAt }));
  return <AffiliatePeople people={people} offers={offers} creatorSlug={creator.slug} />;
}
