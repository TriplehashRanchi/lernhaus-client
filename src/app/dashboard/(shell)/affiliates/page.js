import { requireModule } from "@/lib/auth";
import { dayBound, salesReport } from "@/lib/affiliates";
import { AffiliateSales } from "@/components/affiliates/sales";

export const metadata = { title: "Affiliate sales" };

export default async function AffiliateSalesPage({ searchParams }) {
  const { creator } = await requireModule("affiliates", "/dashboard/affiliates");
  const sp = await searchParams;
  const from = dayBound(sp?.from) ? sp.from : "";
  const to = dayBound(sp?.to) ? sp.to : "";
  const { rows, totals } = await salesReport({ creatorId: creator.id, from: dayBound(from), to: dayBound(to, true) });
  return <AffiliateSales key={`${from}:${to}`} rows={rows} totals={totals} from={from} to={to} />;
}
