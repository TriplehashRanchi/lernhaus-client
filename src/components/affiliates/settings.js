"use client";

import { useState } from "react";
import { setCommission } from "@/app/dashboard/affiliates/actions";
import { th } from "@/components/affiliates/shared";
import { useRunner } from "@/components/courses/use-runner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PERCENT_MAX, PERCENT_MIN } from "@/lib/affiliate-meta";
import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";

const START = 20; // the rate filled in when an offer is switched on

// One offer: the switch, and the percent an affiliate earns.
function Row({ offer }) {
  const { run, pending } = useRunner();
  const on = offer.affiliatePercent != null;
  const [percent, setPercent] = useState(String(offer.affiliatePercent ?? START));
  const earns = Math.floor((offer.priceInr * (Number(percent) || 0)) / 100);

  return (
    <tr className="border-b border-border last:border-0">
      <td className="px-6 py-4">
        <p className="text-lg font-semibold">{offer.title}</p>
        <p className="text-muted-foreground">
          {formatInr(offer.priceInr)}
          {offer.status !== "PUBLISHED" && " · Draft"}
        </p>
      </td>
      <td data-label="Affiliates" className="px-4 py-4">
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={`Affiliates for ${offer.title}`}
          disabled={pending}
          onClick={() => run(() => setCommission(offer.id, on ? null : percent || START), { success: on ? "Affiliates turned off" : "Affiliates turned on" })}
          className={cn("relative inline-flex h-6 w-11 shrink-0 items-center rounded-full outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60", on ? "bg-primary" : "bg-slate-300")}
        >
          <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow transition", on ? "translate-x-5.5" : "translate-x-0.5")} />
        </button>
      </td>
      <td data-label="Commission" className="px-4 py-4">
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => setCommission(offer.id, percent), { success: "Commission saved" });
          }}
        >
          <Input type="number" inputMode="numeric" min={PERCENT_MIN} max={PERCENT_MAX} value={percent} onChange={(e) => setPercent(e.target.value)} aria-label={`Commission percent for ${offer.title}`} className="h-10 w-24" />
          <span className="font-semibold">%</span>
          {on && String(offer.affiliatePercent) !== percent && (
            <Button type="submit" disabled={pending} className="h-10 px-4">
              Save
            </Button>
          )}
        </form>
      </td>
      <td data-label="They earn" className="whitespace-nowrap px-4 py-4">{formatInr(earns)} per sale</td>
    </tr>
  );
}

export function AffiliateSettings({ offers }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Switch affiliates on for an offer and set what they earn on the amount a buyer pays. A new rate applies to new sales. Free offers pay nothing.</p>
      <section aria-label="Offers" className="overflow-hidden rounded-2xl border border-border bg-background">
        {offers.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-muted-foreground">Create a paid offer first.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="stack-table w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-base">
                  <th scope="col" className="px-6 py-4 font-semibold">Offer</th>
                  <th scope="col" className={cn(th, "w-36")}>Affiliates</th>
                  <th scope="col" className={cn(th, "w-72")}>Commission</th>
                  <th scope="col" className={th}>Affiliate earns</th>
                </tr>
              </thead>
              <tbody>
                {offers.map((o) => (
                  <Row key={`${o.id}:${o.affiliatePercent}`} offer={o} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
