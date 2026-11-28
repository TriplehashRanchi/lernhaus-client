import { StudentNav, StudentSearch } from "@/components/learn/nav";

// Left sidebar (search and menu) like the creator dashboard. The lesson player does not use it,
// so the lesson gets the full width.
export default function ShellLayout({ children }) {
  return (
    <div className="flex flex-1 flex-col md:h-[calc(100vh-73px)] md:flex-none md:flex-row md:overflow-hidden">
      <aside className="side-scroll border-b border-border bg-background md:h-full md:w-80 md:shrink-0 md:overflow-y-auto md:border-b-0 md:border-r">
        <StudentSearch />
        <div className="px-3 py-3 md:px-4 md:py-4">
          <StudentNav />
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 md:h-full md:overflow-y-auto">{children}</main>
    </div>
  );
}
