import { requireModule } from "@/lib/auth";
import { payoutsReport } from "@/lib/affiliates";
import { holdDays } from "@/lib/payments";
import { AffiliatePayouts } from "@/components/affiliates/payouts";

export const metadata = { title: "Affiliate payouts" };

export default async function AffiliatePayoutsPage() {
  const { creator } = await requireModule("affiliates", "/dashboard/affiliates/payouts");
  const rows = await payoutsReport(creator.id);
  return <AffiliatePayouts rows={rows} holdDays={holdDays()} />;
}
