import { Suspense } from "react";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { AuthProvider } from "@/components/auth-provider";
import { StudentTopbar } from "@/components/learn/topbar";
import { FullPageSpinner } from "@/components/ui/spinner";

// The student area has the same frame as the creator dashboard: a top bar on every page here.
// The pages inside check the session again for themselves.
async function Frame({ children }) {
  await connection(); // the session is per request
  const user = await requireUser("/learn");
  const creator = await db.creator.findUnique({ where: { userId: user.id }, select: { id: true } });
  const authUser = {
    id: user.id,
    email: user.email,
    name: user.name || user.email,
    avatarUrl: user.avatarUrl,
    role: user.role,
    isCreator: Boolean(creator),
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
    <Suspense fallback={<FullPageSpinner />}>
      <Frame>{children}</Frame>
    </Suspense>
  );
}
