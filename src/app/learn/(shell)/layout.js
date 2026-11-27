import { Search } from "lucide-react";
import { StudentNav } from "@/components/learn/nav";

// Left sidebar (search and menu) like the creator dashboard. The lesson player does not use it,
// so the lesson gets the full width.
export default function ShellLayout({ children }) {
  return (
    <div className="flex flex-1 flex-col md:h-[calc(100vh-73px)] md:flex-none md:flex-row md:overflow-hidden">
      <aside className="side-scroll border-b border-border bg-background md:h-full md:w-80 md:shrink-0 md:overflow-y-auto md:border-b-0 md:border-r">
        <form action="/learn" role="search" className="relative hidden border-b border-border px-4 py-4 md:block">
          <Search className="pointer-events-none absolute left-8 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-700" aria-hidden />
          <input
            type="search"
            name="q"
            placeholder="Search…"
            aria-label="Search my courses"
            className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50"
          />
        </form>
        <div className="px-3 py-3 md:px-4 md:py-4">
          <StudentNav />
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 md:h-full md:overflow-y-auto">{children}</main>
    </div>
  );
}
