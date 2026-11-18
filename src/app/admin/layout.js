import { Suspense } from "react";
import { connection } from "next/server";
import { LogOut } from "lucide-react";
import { requireAdmin } from "@/lib/admin";
import { AdminNav } from "@/components/admin/admin-nav";
import { FullPageSpinner } from "@/components/ui/spinner";

export const metadata = { title: "Admin", robots: { index: false } };

// The platform owner's area. Every page and action checks admin access on the server again.
async function Frame({ children }) {
  await connection();
  const user = await requireAdmin("/admin");
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="sticky top-0 z-40 border-b border-border bg-background">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <span className="text-xl font-semibold tracking-tight text-brand-700">Admin</span>
            <AdminNav />
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-muted-foreground sm:inline">{user.email}</span>
            <form action="/auth/signout" method="post">
              <button type="submit" className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-slate-900">
                <LogOut className="h-4 w-4" aria-hidden /> Logout
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}

export default function AdminLayout({ children }) {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Frame>{children}</Frame>
    </Suspense>
  );
}
