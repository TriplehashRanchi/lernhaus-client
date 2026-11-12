import { Suspense } from "react";
import { connection } from "next/server";
import { requireCreator } from "@/lib/auth";
import { Skeleton } from "@/components/ui/skeleton";

// Full-page editors (offers, later courses) have no dashboard top bar or sidebar,
// but they still require a signed-in creator.
async function Gate({ children }) {
  await connection();
  await requireCreator("/dashboard");
  return children;
}

function Fallback() {
  return (
    <div className="min-h-screen bg-background">
      <div className="h-16 border-b border-border" />
      <div className="space-y-4 p-8">
        <Skeleton className="h-10 w-full max-w-md" />
        <Skeleton className="h-64 w-full max-w-3xl" />
      </div>
    </div>
  );
}

export default function EditorLayout({ children }) {
  return (
    <Suspense fallback={<Fallback />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
