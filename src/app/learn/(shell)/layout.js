import { StudentNav, StudentSearch } from "@/components/learn/nav";
import { StudentMobileNav } from "@/components/learn/mobile-nav";

// Left sidebar (search and menu) like the creator dashboard. The lesson player does not use it,
// so the lesson gets the full width.
export default function ShellLayout({ children }) {
  return (
    <div className="flex flex-1 flex-col md:h-[calc(100vh-73px)] md:flex-none md:flex-row md:overflow-hidden">
      <aside className="side-scroll hidden border-b border-border bg-background md:block md:h-full md:w-80 md:shrink-0 md:overflow-y-auto md:border-b-0 md:border-r">
        <StudentSearch />
        <div className="px-2 py-3 md:py-4">
          <StudentNav />
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 max-md:pb-28 sm:px-8 sm:py-8 md:h-full md:overflow-y-auto">{children}</main>
      <StudentMobileNav />
    </div>
  );
}
