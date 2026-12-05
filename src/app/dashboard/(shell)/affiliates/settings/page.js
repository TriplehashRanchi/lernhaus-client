import { requireModule } from "@/lib/auth";
import { listAffiliateOffers } from "@/lib/affiliates";
import { AffiliateSettings } from "@/components/affiliates/settings";

export const metadata = { title: "Affiliate settings" };

export default async function AffiliateSettingsPage() {
  const { creator } = await requireModule("affiliates", "/dashboard/affiliates/settings");
  const offers = await listAffiliateOffers(creator.id);
  return <AffiliateSettings offers={offers} />;
}
