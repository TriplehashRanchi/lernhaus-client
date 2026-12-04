import { Suspense } from "react";
import { connection } from "next/server";
import { isAffiliateOnly, requireLearner } from "@/lib/auth";
import { isAffiliate } from "@/lib/affiliates";
import { AuthProvider } from "@/components/auth-provider";
import { StudentTopbar } from "@/components/learn/topbar";
import { LearnFrameSkeleton } from "@/components/ui/page-skeletons";
import { LearnRouteSkeleton } from "@/components/skeletons/route/learn-route";

// The student area has the same frame as the creator dashboard: a top bar on every page here.
// The pages inside check the session again for themselves.
async function Frame({ children }) {
  await connection(); // the session is per request
  const user = await requireLearner("/learn");
  const authUser = {
    id: user.id,
    email: user.email,
    name: user.name || user.email,
    avatarUrl: user.avatarUrl,
    role: user.role,
    isAffiliate: await isAffiliate(user.id),
    affiliateOnly: await isAffiliateOnly(user.id),
  };
  return (
    <AuthProvider initialUser={authUser}>
      <div className="flex min-h-screen flex-col bg-surface">
        <StudentTopbar />
        {children}
      </div>
    </AuthProvider>
  );
}

export default function LearnLayout({ children }) {
  return (
    <Suspense fallback={
        <LearnFrameSkeleton>
          <LearnRouteSkeleton />
        </LearnFrameSkeleton>
      }>
      <Frame>{children}</Frame>
    </Suspense>
  );
}
