import Link from "next/link";
import { Lock } from "lucide-react";
import { requireCreator } from "@/lib/auth";

export const metadata = { title: "No access" };

// Where a team member lands when they open a part of the dashboard the owner hasn't given them.
export default async function NoAccessPage() {
  const { creator } = await requireCreator("/dashboard");
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-700">
        <Lock className="h-6 w-6" aria-hidden />
      </span>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight">You don&apos;t have access to this page</h1>
      <p className="mt-2 text-muted-foreground">
        The owner of {creator.displayName} hasn&apos;t given you this part of the dashboard. Ask them if you need it.
      </p>
      <Link href="/dashboard" className="mt-6 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">
        Back to dashboard
      </Link>
    </div>
  );
}
