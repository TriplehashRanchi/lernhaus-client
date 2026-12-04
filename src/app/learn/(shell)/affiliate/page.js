import { Suspense } from "react";
import { connection } from "next/server";
import { Handshake } from "lucide-react";
import { requireLearner } from "@/lib/auth";
import { affiliatePage } from "@/lib/affiliates";
import { AffiliateHome } from "@/components/affiliates/home";
import { EmptyState } from "@/components/empty-state";
import { StudentPageSkeleton } from "@/components/ui/page-skeletons";

export const metadata = { title: "Affiliate" };

// An affiliate's links and earnings, one block for each creator who invited them.
async function Affiliate() {
  await connection(); // the session is per request
  const user = await requireLearner("/learn/affiliate");
  const blocks = await affiliatePage(user.id);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Affiliate</h1>
      {blocks.length === 0 ? (
        <EmptyState icon={Handshake} title="You are not an affiliate yet" description="When a creator invites this email address, your links and earnings show here." />
      ) : (
        blocks.map((b) => <AffiliateHome key={b.id} block={b} />)
      )}
    </div>
  );
}

export default function AffiliatePage() {
  return (
    <Suspense fallback={<StudentPageSkeleton />}>
      <Affiliate />
    </Suspense>
  );
}
