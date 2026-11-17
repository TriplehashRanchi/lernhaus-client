import Link from "next/link";
import { site } from "@/lib/site";

// Frame for the student area: brand bar with a way out. The pages inside check the session.
export default function LearnLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="text-lg font-semibold tracking-tight text-brand-700">
            {site.name}
          </Link>
          <nav aria-label="Student" className="flex items-center gap-5 text-sm font-medium">
            <Link href="/learn" className="text-slate-700 hover:text-slate-900">
              My courses
            </Link>
            <form action="/auth/signout" method="post">
              <button type="submit" className="text-slate-600 hover:text-slate-900">
                Log out
              </button>
            </form>
          </nav>
        </div>
      </header>
      <div className="flex-1">{children}</div>
    </div>
  );
}
