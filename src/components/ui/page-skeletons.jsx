import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

// Grey placeholders shaped like the pages they stand in for, shown while a page loads (in place of a spinner). Each
// one copies the frame of its page (top bar, sidebar, widths), so when the page arrives the content fills in where
// the shapes were instead of the screen jumping.

function Busy({ className, children, label = "Loading" }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      <div aria-hidden className="contents">
        {children}
      </div>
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

// A whole dashboard or admin page while the frame itself is still loading (top bar, sidebar and content).
export function DashboardFrameSkeleton({ search = true }) {
  return (
    <Busy className="flex min-h-screen flex-col bg-surface">
      <TopbarSkeleton />
      <div className="flex flex-1 md:h-[calc(100vh-73px)] md:flex-none md:overflow-hidden">
        <SidebarSkeleton search={search} />
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <DashboardContentSkeleton />
        </main>
      </div>
    </Busy>
  );
}

// The content of a dashboard page (the frame around it is already on screen).
export function DashboardPageSkeleton() {
  return (
    <Busy>
      <DashboardContentSkeleton />
    </Busy>
  );
}

// A list of posts or messages, for the community pages (inside their frame).
export function FeedSkeleton({ items = 4 }) {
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

// A community area (sidebar of channels and a feed) under a top bar that is already on screen.
export function CommunityFrameSkeleton({ topbar = false }) {
  return (
    <Busy className={cn("flex flex-col bg-surface", topbar ? "min-h-screen" : "flex-1")}>
      {topbar && <TopbarSkeleton />}
      <div className="flex flex-1 md:h-[calc(100vh-73px)] md:flex-none md:overflow-hidden">
        <SidebarSkeleton search={false} links={7} />
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <FeedSkeleton />
        </main>
      </div>
    </Busy>
  );
}

// The student area while its frame loads: the top bar and the course grid.
export function LearnFrameSkeleton() {
  return (
    <Busy className="flex min-h-screen flex-col bg-surface">
      <TopbarSkeleton />
      <CourseGridContent />
    </Busy>
  );
}

function CourseGridContent() {
  return (
    <div className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-8 sm:px-8">
      <div className="space-y-3">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl border border-border bg-background">
            <Skeleton className="aspect-video w-full rounded-none" />
            <div className="space-y-3 p-5">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-2 w-full rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// A student page with a grid of course cards (the top bar is already on screen).
export function CourseGridSkeleton() {
  return (
    <Busy className="flex flex-1 flex-col">
      <CourseGridContent />
    </Busy>
  );
}

// One course for a student: a banner with the title and progress, then the sections and their lessons.
export function CourseOutlineSkeleton({ fullScreen = false }) {
  return (
    <Busy className={cn("flex flex-col bg-surface", fullScreen ? "min-h-screen" : "flex-1")}>
      {fullScreen && <TopbarSkeleton />}
      <div className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-4 py-8 sm:px-8">
        <div className="flex flex-col gap-6 rounded-2xl border border-border bg-background p-6 sm:flex-row">
          <Skeleton className="aspect-video w-full rounded-xl sm:w-72" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="mt-6 h-2 w-full rounded-full" />
            <Skeleton className="h-10 w-40 rounded-lg" />
          </div>
        </div>
        {[4, 3, 3].map((lessons, s) => (
          <div key={s} className="overflow-hidden rounded-2xl border border-border bg-background">
            <div className="border-b border-border p-4">
              <Skeleton className="h-5 w-48" />
            </div>
            {Array.from({ length: lessons }, (_, i) => (
              <div key={i} className="flex items-center gap-3 border-b border-border p-4 last:border-b-0">
                <Skeleton className="size-6 rounded-full" />
                <Skeleton className="h-4" style={{ width: `${35 + (((s + 1) * (i + 2) * 11) % 40)}%` }} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </Busy>
  );
}

// A lesson: the video area, the title bar under it, and the lesson list on the right.
export function LessonSkeleton({ fullScreen = false }) {
  return (
    <Busy className={cn("flex flex-col bg-surface", fullScreen ? "min-h-screen" : "flex-1")}>
      {fullScreen && <TopbarSkeleton />}
      <div className="flex flex-1 flex-col lg:flex-row">
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="aspect-video w-full animate-pulse bg-slate-800 lg:aspect-auto lg:min-h-[60vh] lg:flex-1" />
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-background px-4 py-3">
            <Skeleton className="h-7 w-2/3 max-w-md" />
            <Skeleton className="h-10 w-40 rounded-lg" />
          </div>
        </main>
        <aside className="space-y-4 border-t border-slate-200 bg-white p-4 lg:w-96 lg:border-l lg:border-t-0">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </aside>
      </div>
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

// A school's public page: the cover, the school's photo and name, and its offers.
export function StorefrontSkeleton() {
  return (
    <Busy className="min-h-screen bg-background">
      <Skeleton className="h-48 w-full rounded-none sm:h-64" />
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="-mt-12 flex flex-col items-center gap-3 text-center">
          <Skeleton className="size-24 rounded-full border-4 border-background" />
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="grid gap-6 py-12 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="overflow-hidden rounded-2xl border border-border">
              <Skeleton className="aspect-video w-full rounded-none" />
              <div className="space-y-3 p-5">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-6 w-24" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Busy>
  );
}

// An offer's sales page: the picture and description, with the checkout card beside them.
export function OfferPageSkeleton() {
  return (
    <Busy className="min-h-screen bg-surface">
      <div className="flex h-16 items-center border-b border-border bg-background px-4 sm:px-8">
        <Skeleton className="size-9 rounded-full" />
        <Skeleton className="ml-3 h-5 w-40" />
      </div>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-8 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-6">
          <Skeleton className="aspect-video w-full rounded-2xl" />
          <Skeleton className="h-9 w-3/4" />
          <div className="space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
        <div className="h-fit space-y-4 rounded-2xl border border-border bg-background p-6">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-12 w-full rounded-lg" />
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

// A student page of figures and lists (achievements, affiliate), under the student top bar.
export function StudentPageSkeleton() {
  return (
    <Busy className="flex-1 px-4 py-8 sm:px-8">
      <DashboardContentSkeleton />
    </Busy>
  );
}
