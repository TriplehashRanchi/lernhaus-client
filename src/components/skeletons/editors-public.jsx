import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { Logo } from "@/components/logo";

// Skeletons for the full-screen editors (no dashboard frame) and the public pages. Each one copies the real
// page's wrappers, so the page fills in where the grey shapes were.

// A field: a small label and an input box.
function Field({ label = "w-24", input = "h-11", className }) {
  return (
    <div className={className}>
      <Skeleton className={cn("h-4", label)} />
      <Skeleton className={cn("mt-2 w-full rounded-lg", input)} />
    </div>
  );
}

// The strip of tabs above an editor's form. The labels never change, so they are real text.
function TabStrip({ tabs }) {
  return (
    <div className="mb-6 flex gap-1 rounded-xl bg-surface p-1">
      {tabs.map((label, i) => (
        <span key={label} className={cn("flex-1 rounded-lg px-3 py-2 text-center text-sm font-medium", i === 0 ? "bg-slate-800 text-white" : "text-muted-foreground")}>
          {label}
        </span>
      ))}
    </div>
  );
}

// The phone-shaped preview on the right of the offer and storefront editors.
function PhonePreview({ children }) {
  return (
    <aside className="hidden flex-1 border-l border-border bg-surface px-6 py-8 lg:block">
      <p className="mb-4 text-center text-xs font-medium uppercase tracking-wide text-muted-foreground">Live preview</p>
      <div className="mx-auto w-full max-w-[340px] rounded-[2.5rem] border-[10px] border-slate-900 bg-slate-900 shadow-xl">
        <div className="flex h-[640px] flex-col overflow-hidden rounded-[1.9rem] bg-background">
          <div aria-hidden className="mx-auto mt-2 h-5 w-24 shrink-0 rounded-full bg-slate-900" />
          <div className="flex-1 overflow-hidden">{children}</div>
        </div>
      </div>
    </aside>
  );
}

// The 64px bar of the offer and storefront editors: a close button, the creator and page name, then buttons.
function EditorBar({ title, buttons }) {
  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-border bg-background px-4 sm:px-6">
      <Skeleton className="size-9 rounded-full" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <Skeleton className="h-3 w-28" />
        {title ? <h1 className="truncate text-lg font-semibold leading-tight">{title}</h1> : <Skeleton className="h-5 w-48" />}
      </div>
      {buttons.map((w, i) => (
        <Skeleton key={i} className={cn("h-9 rounded-lg", w)} />
      ))}
    </header>
  );
}

// The offer editor: offer details form with tabs on the left and the phone preview on the right.
export function OfferEditorSkeleton({ isNew = false }) {
  return (
    <Busy className="flex min-h-screen flex-col bg-background">
      <EditorBar title={isNew ? "Create offer" : null} buttons={isNew ? ["w-20"] : ["w-20", "w-20", "w-24", "w-20"]} />
      <div className="flex flex-1 flex-col lg:flex-row">
        <div className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:max-w-3xl">
          <TabStrip tabs={["Offer details", "Content", "After purchase"]} />
          <div className="space-y-6">
            <Field label="w-20" />
            <div>
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-1.5 h-3 w-80 max-w-full" />
              <div className="mt-1.5 flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-border p-3">
                <Skeleton className="aspect-video w-48 rounded-lg" />
                <Skeleton className="h-9 w-32 rounded-lg" />
              </div>
            </div>
            <div>
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-1.5 h-9 w-full rounded-t-lg rounded-b-none" />
              <Skeleton className="h-40 w-full rounded-t-none rounded-b-lg" />
            </div>
            <div>
              <Skeleton className="h-4 w-20" />
              <Skeleton className="mt-1.5 h-11 w-52 rounded-xl" />
            </div>
            <div className="space-y-4 rounded-xl border border-border p-4">
              <h2 className="font-semibold">Pricing</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="w-16" />
                <Field label="w-12" />
              </div>
              <div className="flex items-center gap-2">
                <Skeleton className="size-4 rounded" />
                <Skeleton className="h-4 w-72 max-w-full" />
              </div>
            </div>
            <Field label="w-20" />
          </div>
        </div>
        <PhonePreview>
          <div className="space-y-3 px-4 pb-4 pt-3">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-8 w-28" />
            <Skeleton className="aspect-video w-full rounded-lg" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </PhonePreview>
      </div>
    </Busy>
  );
}

// The storefront editor: banner and tagline form with tabs, and the phone preview of the storefront.
export function StorefrontEditorSkeleton() {
  return (
    <Busy className="flex min-h-screen flex-col bg-background">
      <EditorBar title="Edit storefront" buttons={["w-24", "w-20"]} />
      <div className="flex flex-1 flex-col lg:flex-row">
        <div className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:max-w-3xl">
          <TabStrip tabs={["Banner & tagline", "Sections", "Social links"]} />
          <div className="space-y-6">
            <div>
              <Skeleton className="h-4 w-16" />
              <Skeleton className="mt-1.5 h-3 w-96 max-w-full" />
              <div className="mt-1.5 flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-border p-3">
                <Skeleton className="aspect-[16/5] w-64 rounded-lg" />
                <Skeleton className="h-10 w-32 rounded-lg" />
              </div>
            </div>
            <div>
              <Skeleton className="h-4 w-16" />
              <Skeleton className="mt-1.5 h-3 w-44" />
              <Skeleton className="mt-1.5 h-11 w-full rounded-lg" />
            </div>
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        </div>
        <PhonePreview>
          <Skeleton className="mx-3 mt-3 h-24 rounded-lg" />
          <div className="px-4">
            <div className="-mt-8 flex items-end justify-between gap-2">
              <Skeleton className="size-16 rounded-full border-4 border-background" />
              <div className="flex gap-1.5 pb-1">
                <Skeleton className="size-7" />
                <Skeleton className="size-7" />
              </div>
            </div>
            <Skeleton className="mt-3 h-6 w-40" />
            <Skeleton className="mt-2 h-3 w-56 max-w-full" />
            <Skeleton className="mt-5 h-5 w-24" />
            <Skeleton className="mt-3 aspect-video w-3/4 rounded-xl" />
          </div>
        </PhonePreview>
      </div>
    </Busy>
  );
}

// The email editor: a bar with a back button and two buttons, the form on the left and the email preview on the right.
export function AutomationEditorSkeleton() {
  return (
    <Busy className="flex min-h-screen flex-col bg-surface">
      <header className="flex flex-wrap items-center gap-3 border-b border-border bg-background px-4 py-3 sm:px-6">
        <Skeleton className="size-10 rounded-full" />
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold leading-tight">Edit email</h1>
          <Skeleton className="mt-1 h-4 w-56 max-w-full" />
        </div>
        <Skeleton className="h-10 w-36 rounded-lg" />
        <Skeleton className="h-10 w-24 rounded-lg" />
      </header>
      <div className="grid flex-1 gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-5 rounded-2xl border border-border bg-background p-5">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Field label="w-16" input="h-11" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-3 w-full max-w-md" />
            <div className="flex flex-wrap gap-2">
              {[24, 20, 28, 24].map((w, i) => (
                <Skeleton key={i} className="h-7 rounded-full" style={{ width: `${w * 4}px` }} />
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-10 w-full rounded-b-none" />
            <Skeleton className="h-56 w-full rounded-t-none" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-11 w-full rounded-lg" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
        </div>
        <div className="lg:self-start">
          <div className="overflow-hidden rounded-2xl border border-border bg-background">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div className="min-w-0 space-y-1.5">
                <Skeleton className="h-3 w-44" />
                <Skeleton className="h-4 w-56" />
              </div>
              <div className="flex gap-1">
                <Skeleton className="h-8 w-9 rounded-md" />
                <Skeleton className="h-8 w-9 rounded-md" />
              </div>
            </div>
            <div className="h-[40rem] bg-slate-100 p-6">
              <Skeleton className="mx-auto h-full w-full max-w-lg bg-slate-200/70" />
            </div>
          </div>
        </div>
      </div>
    </Busy>
  );
}

// The certificate editor: a bar, the long form on the left (course, designs, logo, title, message, signatures) and the
// certificate sheet on a grey panel on the right.
export function CertificateEditorSkeleton({ isNew = true }) {
  return (
    <Busy className="flex min-h-screen flex-col bg-background">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <div>
            <Skeleton className="h-4 w-28" />
            <h1 className="mt-1 text-xl font-semibold leading-tight">{isNew ? "Create certificate" : "Edit certificate"}</h1>
          </div>
        </div>
        <Skeleton className="h-11 w-24 rounded-lg" />
      </header>
      <div className="grid flex-1 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
        <div className="space-y-6 border-border p-4 sm:p-6 lg:border-r">
          <Field label="w-16" input="h-12 rounded-xl" />
          <div>
            <Skeleton className="h-4 w-16" />
            <div className="mt-1.5 grid grid-cols-2 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="rounded-xl border-2 border-border p-1.5">
                  <Skeleton className="aspect-[1.414] w-full rounded-md" />
                  <Skeleton className="mx-1 mt-2 h-4 w-20" />
                </div>
              ))}
            </div>
          </div>
          <Skeleton className="h-16 w-full rounded-xl" />
          <div>
            <Skeleton className="h-4 w-12" />
            <div className="mt-1.5 flex items-center gap-3">
              <Skeleton className="size-16 rounded-lg" />
              <Skeleton className="h-10 w-28 rounded-lg" />
            </div>
          </div>
          <Field label="w-12" input="h-12 rounded-xl" />
          <Field label="w-20" input="h-24 rounded-xl" />
          <div>
            <Skeleton className="h-4 w-24" />
            <div className="mt-1.5 space-y-2 rounded-xl border border-border p-3">
              <Skeleton className="h-16 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          </div>
        </div>
        <div className="hidden items-center justify-center bg-slate-100 p-8 lg:flex">
          <Skeleton className="aspect-[1.414] w-full max-w-4xl rounded-md bg-white shadow-lg" />
        </div>
      </div>
    </Busy>
  );
}

// The course editor: a 64px bar (back button, title, buttons), the tab list on the left and the section list on the right.
export function CourseEditorSkeleton() {
  return (
    <Busy className="flex h-dvh flex-col overflow-hidden bg-surface">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-border bg-background px-4 sm:px-6">
        <Skeleton className="size-9 rounded-full" />
        <Skeleton className="h-6 w-64 max-w-[40%] flex-1" />
        <div className="flex-1" />
        <Skeleton className="h-9 w-36 rounded-lg" />
        <Skeleton className="h-6 w-16 rounded-full" />
        <Skeleton className="h-9 w-20 rounded-lg" />
        <Skeleton className="h-9 w-20 rounded-lg" />
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <nav className="flex shrink-0 gap-1 overflow-hidden border-b border-border bg-background p-2 md:w-96 md:flex-col md:border-b-0 md:border-r md:p-4">
          {["Curriculum", "Information", "Drip", "QnA"].map((label, i) => (
            <div key={label} className={cn("flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold", i === 0 ? "bg-brand-50 text-brand-700" : "text-muted-foreground")}>
              <Skeleton className={cn("size-8 rounded-full", i === 0 && "bg-brand-200")} />
              {label}
            </div>
          ))}
        </nav>
        <main className="min-h-0 min-w-0 flex-1 overflow-hidden px-4 py-6 sm:px-8">
          <div className="overflow-hidden rounded-2xl border border-border bg-background">
            <div className="border-b border-border px-6 py-5">
              <h2 className="text-xl font-semibold">Create your content</h2>
            </div>
            <div className="space-y-5 p-4 sm:p-5">
              {[3, 2, 3].map((lessons, s) => (
                <div key={s} className="rounded-2xl border border-border bg-background pb-5">
                  <div className="pt-5">
                    <Skeleton className="h-10 w-1/2 max-w-sm rounded-l-none rounded-r-full bg-slate-300" />
                  </div>
                  <div className="mt-4 space-y-3 px-5 sm:pl-12 sm:pr-5">
                    {Array.from({ length: lessons }, (_, i) => (
                      <div key={i} className="flex items-center gap-3 rounded-xl bg-slate-100 px-4 py-3">
                        <Skeleton className="size-9 bg-slate-200" />
                        <Skeleton className="h-4 bg-slate-200" style={{ width: `${30 + (((s + 2) * (i + 3) * 13) % 35)}%` }} />
                      </div>
                    ))}
                    <Skeleton className="h-4 w-36" />
                  </div>
                </div>
              ))}
              <div className="rounded-2xl border border-border bg-background px-5 py-4">
                <Skeleton className="h-11 w-52 rounded-lg" />
              </div>
            </div>
          </div>
        </main>
      </div>
    </Busy>
  );
}

// The creator's "View as student" course page, under the thin preview bar: the purple banner, then the course
// content list with "About this course" beside it. It is only what goes inside `main`, below the bar.
export function PreviewOverviewSkeleton() {
  return (
    <Busy className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-6xl">
        <div className="rounded-3xl bg-slate-200 p-6 sm:p-8">
          <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-4">
              <Skeleton className="h-10 w-3/4 bg-slate-300" />
              <Skeleton className="h-4 w-40 bg-slate-300" />
              <Skeleton className="h-7 w-56 rounded-full bg-slate-300" />
              <Skeleton className="mt-2 h-12 w-48 rounded-xl bg-slate-300" />
            </div>
            <div className="hidden lg:block">
              <Skeleton className="aspect-video w-full rounded-2xl bg-slate-300" />
            </div>
          </div>
        </div>
        <div className="mt-8 space-y-6">
          <section className="rounded-2xl bg-white p-5 sm:p-8">
            <Skeleton className="h-7 w-32" />
            <Skeleton className="mt-3 h-4 w-72 max-w-full" />
            <div className="mt-6 space-y-3.5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4 rounded-lg border border-slate-200 bg-white px-4 py-4">
                  <Skeleton className="size-5" />
                  <Skeleton className="h-5 w-1/3" />
                  <Skeleton className="ml-auto hidden h-4 w-32 sm:block" />
                </div>
              ))}
            </div>
          </section>
          <aside className="rounded-2xl bg-white p-5 sm:p-8">
            <Skeleton className="h-6 w-48" />
            <div className="mt-4 space-y-2.5">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </aside>
        </div>
      </div>
    </Busy>
  );
}

// The creator's "View as student" lesson page, under the preview bar: the lesson on the left (media, then a title bar
// with tabs and the complete button) and the course content panel on the right.
export function PreviewLessonSkeleton() {
  return (
    <Busy className="flex flex-1 flex-col bg-surface lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-1 items-center justify-center px-4 py-4 sm:px-8">
          <div className="aspect-video w-full max-w-5xl animate-pulse rounded-xl bg-slate-800" />
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 border-y border-slate-200 bg-background px-4">
          <Skeleton className="my-4 h-7 w-1/2 max-w-md" />
          <div className="flex items-center gap-6">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-20" />
            <Skeleton className="my-3 h-10 w-40 rounded-lg" />
          </div>
        </div>
        <div className="min-h-[30vh] bg-surface px-4 py-6">
          <div className="mx-auto w-full max-w-4xl space-y-2.5 rounded-xl bg-white p-5">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      </div>
      <aside className="border-t border-slate-200 bg-white p-4 lg:w-[min(28rem,30%)] lg:shrink-0 lg:border-l lg:border-t-0">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Course Content</h2>
        <div className="mt-4 space-y-2 border-t border-slate-200 pt-4">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-3 h-2.5 w-full rounded-full" />
        </div>
        <div className="mt-5 space-y-3 border-t border-slate-200 pt-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3.5 rounded-xl border border-slate-200 bg-white px-4 py-3.5">
              <Skeleton className="size-7 rounded-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
      </aside>
    </Busy>
  );
}

// The inside of a school's page (banner, photo, name, a row of offer cards), without the brand bar and footer: the
// student's own Storefront tab shows it inside the student frame.
export function StorefrontBodySkeleton() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-20 sm:px-6">
      <Skeleton className="mt-4 h-40 w-full rounded-xl sm:h-56 lg:h-64" />
      <div className="relative px-1 sm:px-4">
        <div className="-mt-12 flex flex-wrap items-end justify-between gap-4 sm:-mt-14">
          <Skeleton className="size-24 rounded-full border-4 border-background bg-slate-300 sm:size-28" />
          <div className="flex items-center gap-2 pb-1">
            <Skeleton className="size-10 rounded-lg" />
            <Skeleton className="size-10 rounded-lg" />
            <Skeleton className="size-10 rounded-lg" />
          </div>
        </div>
        <Skeleton className="mt-4 h-9 w-72 max-w-full sm:h-10" />
        <Skeleton className="mt-3 h-6 w-full max-w-md" />
        <div className="mt-5 max-w-2xl space-y-2.5">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
      <section className="mt-10 border-t border-border pt-8 sm:mx-4">
        <h2 className="text-[22px] font-semibold tracking-tight">Offers</h2>
        <ul className="mt-6 grid gap-3 sm:hidden">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="flex items-center gap-3 rounded-lg bg-background p-2.5 shadow-[0_1px_2px_rgba(30,41,82,0.04),0_2px_8px_rgba(30,41,82,0.04)]">
              <Skeleton className="aspect-video w-[120px] shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="mt-2 h-4 w-2/3" />
                <Skeleton className="mt-2.5 h-5 w-16" />
              </div>
            </li>
          ))}
        </ul>
        <div className="-mx-1 mt-6 hidden gap-5 sm:flex overflow-hidden px-1 pb-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex w-[min(84vw,24rem)] shrink-0">
              <div className="flex w-full flex-col rounded-2xl border border-border bg-background p-5">
                <Skeleton className="aspect-video w-full rounded-xl" />
                <Skeleton className="mt-3.5 h-5 w-3/4" />
                <Skeleton className="mt-2 h-5 w-1/2" />
                <div className="mt-auto pt-4">
                  <Skeleton className="mb-2.5 h-8 w-24" />
                  <Skeleton className="h-11 w-full rounded-lg" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

// A school's public page: brand bar, the banner, the round photo with the name and tagline, one row of offer cards.
export function SchoolPageSkeleton() {
  return (
    <Busy className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex min-h-14 max-w-6xl items-center px-4 py-1 sm:px-6">
          <Logo className="text-2xl" />
        </div>
      </header>
      <div className="flex-1">
        <StorefrontBodySkeleton />
      </div>
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 sm:flex-row sm:px-6">
          <Skeleton className="h-3 w-44" />
          <Skeleton className="h-3 w-40" />
        </div>
      </footer>
    </Busy>
  );
}

// An offer's sales page: two halves, the offer on white (avatar, title, creator, price, picture, description) and the
// payment panel on grey (heading, billing box with three rows, receipt summary, pay button).
export function SalesPageSkeleton() {
  return (
    <Busy className="grid min-h-screen lg:grid-cols-2">
      <article className="relative bg-background px-6 pb-28 pt-24 lg:flex lg:justify-end lg:px-12 lg:pb-12">
        <Skeleton className="absolute left-5 top-5 size-11 rounded-full" />
        <div className="flex w-full min-w-0 max-w-[34rem] flex-col">
          <Skeleton className="h-9 w-4/5 sm:h-10" />
          <Skeleton className="mt-4 h-4 w-40" />
          <Skeleton className="mt-4 h-10 w-32" />
          <Skeleton className="mt-6 aspect-video w-full rounded-lg" />
          <div className="mt-6 space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <div className="mt-10 space-y-2">
            <Skeleton className="h-6 w-56" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
          <div className="mt-12 space-y-2 border-t border-border pt-5">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        </div>
      </article>

      <aside className="bg-slate-50 px-6 pb-28 pt-10 lg:border-l lg:border-border lg:px-12 lg:pb-12 lg:pt-16">
        <div className="w-full max-w-[34rem] lg:sticky lg:top-16">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="mt-2 h-5 w-full max-w-sm" />
          <div className="mt-6 space-y-5">
            <div className="rounded-xl border border-border bg-background p-4">
              <Skeleton className="mb-3 h-6 w-44" />
              <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                <Skeleton className="h-14 w-full rounded-none" />
                <Skeleton className="h-14 w-full rounded-none" />
                <Skeleton className="h-14 w-full rounded-none" />
              </div>
            </div>
            <div className="bg-background px-5 pb-5 pt-5">
              <Skeleton className="h-6 w-24" />
              <div className="mt-3 flex items-center justify-between gap-4">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-16" />
              </div>
              <Skeleton className="mt-4 h-5 w-40" />
              <div className="mt-4 flex items-center justify-between border-t border-dashed border-border pt-4">
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-5 w-20" />
              </div>
            </div>
            <Skeleton className="h-14 w-full rounded-lg" />
            <Skeleton className="mx-auto h-3 w-64 max-w-full" />
          </div>
        </div>
      </aside>
    </Busy>
  );
}

// The purchase receipt: a green header with the tick and the amount, the white receipt card, the billing card and the
// "Start learning" button, in a narrow phone-width column.
export function ReceiptSkeleton() {
  return (
    <Busy className="min-h-screen bg-background">
      <div className="mx-auto min-h-screen max-w-[34rem] bg-slate-100 pb-10">
        <div className="flex flex-col items-center bg-green-600 px-6 pb-16 pt-10">
          <Skeleton className="size-16 rounded-full bg-green-500" />
          <Skeleton className="mt-6 h-7 w-56 bg-green-500" />
          <Skeleton className="mt-3 h-10 w-36 bg-green-500" />
        </div>
        <div className="-mt-8 px-5">
          <div className="rounded-xl bg-background px-5 pb-5 pt-5 shadow-sm">
            <div className="border-b border-border pb-4">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-2 h-6 w-64 max-w-full" />
            </div>
            <div className="pt-4">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="mt-2 h-6 w-3/4" />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-4">
              {[0, 1].map((i) => (
                <div key={i}>
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="mt-2 h-5 w-32" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4 space-y-4 px-5">
          <div className="rounded-2xl bg-background p-5 shadow-sm">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-2 h-6 w-48" />
            <Skeleton className="mt-2 h-4 w-56 max-w-full" />
            <Skeleton className="mt-2 h-4 w-32" />
          </div>
          <Skeleton className="h-14 w-full rounded-lg" />
          <Skeleton className="mx-auto h-3 w-48" />
        </div>
      </div>
    </Busy>
  );
}

// A public certificate page: the "valid" pill and the print button, then the certificate sheet.
export function CertificatePageSkeleton() {
  return (
    <Busy className="mx-auto w-full max-w-5xl px-4 py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-9 w-72 max-w-full rounded-full" />
        <Skeleton className="h-10 w-32 rounded-lg" />
      </div>
      <Skeleton className="aspect-[1.414] w-full rounded-md shadow-lg" />
    </Busy>
  );
}
