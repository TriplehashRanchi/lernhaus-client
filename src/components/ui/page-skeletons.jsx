import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

// Grey placeholders shaped like the pages they stand in for, shown while a page loads (in place of a spinner). Each
// one copies the frame of its page (top bar, sidebar, widths), so when the page arrives the content fills in where
// the shapes were instead of the screen jumping.

export function Busy({ className, children, label = "Loading" }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      {/* The children stay direct children, so the spacing classes in `className` reach them. */}
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

// The 73px bar at the top of the dashboard, admin and student pages.
export function TopbarSkeleton() {
  return (
    <div className="flex h-[73px] shrink-0 items-center justify-between border-b border-border bg-background px-4 sm:px-6">
      <Skeleton className="h-7 w-36" />
      <div className="flex items-center gap-3">
        <Skeleton className="hidden h-9 w-24 rounded-lg sm:block" />
        <Skeleton className="size-10 rounded-full" />
      </div>
    </div>
  );
}

// The left column of pages (search box and the list of links).
export function SidebarSkeleton({ search = true, links = 9 }) {
  return (
    <aside className="hidden border-r border-border bg-background md:flex md:h-full md:w-80 md:shrink-0 md:flex-col">
      {search && (
        <div className="border-b border-border px-2 py-4">
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
      )}
      <div className="space-y-2 px-4 py-4">
        {Array.from({ length: links }, (_, i) => (
          <div key={i} className="flex items-center gap-3 py-2">
            <Skeleton className="size-5 rounded" />
            <Skeleton className="h-4" style={{ width: `${45 + ((i * 17) % 35)}%` }} />
          </div>
        ))}
      </div>
    </aside>
  );
}

// The inside of a dashboard or admin page: a heading, a row of figures and a list.
export function DashboardContentSkeleton({ stats = 3, rows = 6 }) {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-10 w-36 rounded-lg" />
      </div>
      {stats > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: stats }, (_, i) => (
            <div key={i} className="space-y-3 rounded-2xl border border-border bg-background p-5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-32" />
            </div>
          ))}
        </div>
      )}
      <div className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="border-b border-border p-4">
          <Skeleton className="h-5 w-40" />
        </div>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-b border-border p-4 last:border-b-0">
            <Skeleton className="size-10 shrink-0 rounded-lg" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4" style={{ width: `${40 + ((i * 13) % 35)}%` }} />
              <Skeleton className="h-3 w-1/4" />
            </div>
            <Skeleton className="hidden h-4 w-20 sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}

// A list of posts, the default inside a community frame.
function FeedSkeleton({ items = 4 }) {
  return (
    <Busy className="mx-auto w-full max-w-3xl space-y-4">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-24 w-full rounded-2xl" />
      {Array.from({ length: items }, (_, i) => (
        <div key={i} className="space-y-3 rounded-2xl border border-border bg-background p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4" style={{ width: `${55 + ((i * 19) % 35)}%` }} />
        </div>
      ))}
    </Busy>
  );
}

// A full-screen editor (course, offer, storefront, automation): its own bar with a back link and save button,
// the form on the left and a preview or settings column on the right.
export function EditorSkeleton() {
  return (
    <Busy className="flex min-h-screen flex-col bg-surface">
      <div className="flex h-[73px] shrink-0 items-center justify-between border-b border-border bg-background px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Skeleton className="size-9 rounded-lg" />
          <Skeleton className="h-6 w-48" />
        </div>
        <Skeleton className="h-10 w-28 rounded-lg" />
      </div>
      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-8 sm:px-8 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          {[3, 2, 4].map((fields, i) => (
            <div key={i} className="space-y-4 rounded-2xl border border-border bg-background p-6">
              <Skeleton className="h-5 w-40" />
              {Array.from({ length: fields }, (_, f) => (
                <div key={f} className="space-y-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-11 w-full rounded-lg" />
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="space-y-4">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
      </div>
    </Busy>
  );
}

// A page that is one card in the middle of the screen (a receipt, a certificate, the demo door, a form).
export function CenteredCardSkeleton({ fullScreen = true, wide = false }) {
  return (
    <Busy className={cn("flex w-full items-center justify-center bg-surface px-4 py-12", fullScreen ? "min-h-screen" : "min-h-[50vh]")}>
      <div className={cn("w-full space-y-5 rounded-3xl border border-border bg-background p-8", wide ? "max-w-3xl" : "max-w-lg")}>
        <Skeleton className="mx-auto size-14 rounded-full" />
        <Skeleton className="mx-auto h-8 w-2/3" />
        <Skeleton className="mx-auto h-4 w-5/6" />
        {wide && <Skeleton className="aspect-[1.414] w-full rounded-xl" />}
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>
    </Busy>
  );
}

// A form inside a page (no frame): a few labelled fields and a button.
export function FormSkeleton({ fields = 3 }) {
  return (
    <Busy className="space-y-5">
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
      ))}
      <Skeleton className="h-11 w-40 rounded-lg" />
    </Busy>
  );
}

// The frames below stand in for a layout while it checks who is signed in. They hold the skeleton of the page being
// opened (chosen from the address by the *-route-skeleton components), so a refresh shows the same shapes as a click.

// Dashboard or admin: top bar, sidebar and the padded content area.
export function DashboardFrameSkeleton({ search = true, children }) {
  return (
    <div aria-busy="true" className="flex min-h-screen flex-col bg-surface">
      <TopbarSkeleton />
      <div className="flex flex-1 md:h-[calc(100vh-73px)] md:flex-none md:overflow-hidden">
        <SidebarSkeleton search={search} />
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {children ?? (
            <Busy>
              <DashboardContentSkeleton />
            </Busy>
          )}
        </main>
      </div>
    </div>
  );
}

// A community area: channel sidebar and padded content, with the top bar when the layout above has none.
export function CommunityFrameSkeleton({ topbar = false, children }) {
  return (
    <div aria-busy="true" className={cn("flex flex-col bg-surface", topbar ? "min-h-screen" : "flex-1")}>
      {topbar && <TopbarSkeleton />}
      <div className="flex flex-1 md:h-[calc(100vh-73px)] md:flex-none md:overflow-hidden">
        <SidebarSkeleton search={false} links={7} />
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {children ?? (
            <Busy>
              <FeedSkeleton />
            </Busy>
          )}
        </main>
      </div>
    </div>
  );
}

// The student area: the top bar over whatever the page needs (its own sidebar frame, a lesson, the community).
export function LearnFrameSkeleton({ children }) {
  return (
    <div aria-busy="true" className="flex min-h-screen flex-col bg-surface">
      <TopbarSkeleton />
      {children ?? <StudentShellSkeleton />}
    </div>
  );
}

// The student pages' sidebar and padded content (learn/(shell)/layout.js).
export function StudentShellSkeleton({ children }) {
  return (
    <div className="flex flex-1 md:h-[calc(100vh-73px)] md:flex-none md:overflow-hidden">
      <SidebarSkeleton links={6} />
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
        {children ?? (
          <Busy>
            <DashboardContentSkeleton />
          </Busy>
        )}
      </main>
    </div>
  );
}
