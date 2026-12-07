import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";

function StatCard({ label }) {
  return (
    <div className="flex flex-col rounded-xl bg-card p-5 text-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <Skeleton className="size-9 rounded-full" />
      </div>
      <Skeleton className="mt-3 h-9 w-32" />
      <Skeleton className="mt-2.5 h-5 w-40 max-w-full" />
      <Skeleton className="mt-3 h-9 w-full" />
    </div>
  );
}

// One of the "start here" cards under the figures.
function StartCard() {
  return (
    <div className="flex flex-col rounded-xl bg-card p-6">
      <div className="flex items-center gap-3.5">
        <Skeleton className="size-12 shrink-0 rounded-full" />
        <Skeleton className="h-6 w-48 max-w-full" />
      </div>
      <Skeleton className="mt-5 h-4 w-full" />
      <Skeleton className="mt-2.5 h-4 w-2/3" />
      <Skeleton className="mt-8 h-11 w-36 rounded-lg" />
    </div>
  );
}

function Panel({ title, description, className, children }) {
  return (
    <div className={`flex flex-col rounded-xl bg-card p-5 text-sm ${className ?? ""}`}>
      <div className="mb-4">
        <h2 className="text-base font-semibold">{title}</h2>
        {description ? <p className="mt-0.5 text-sm text-muted-foreground">{description}</p> : <Skeleton className="mt-1.5 h-4 w-56 max-w-full" />}
      </div>
      {children}
    </div>
  );
}

export default function Loading() {
  return (
    <Busy className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Skeleton className="h-5 w-48" />
          <Skeleton className="mt-2 h-9 w-72 max-w-full" />
          <p className="mt-1 text-muted-foreground">Here is how your teaching business is doing.</p>
        </div>
        <Skeleton className="h-11 w-80 max-w-full rounded-xl" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Earnings" />
        <StatCard label="Sales" />
        <StatCard label="New students" />
        <StatCard label="Completion rate" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <StartCard />
        <StartCard />
      </div>

      <div>
        <h2 className="mb-3 text-xl font-semibold tracking-tight">Create digital products</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <StartCard />
          <StartCard />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Earnings" className="lg:col-span-2">
          <Skeleton className="mb-4 h-9 w-56" />
          <Skeleton className="h-64 w-full" />
        </Panel>
        <Panel title="Top offers">
          <ul className="space-y-4">
            {[0, 1, 2, 3].map((i) => (
              <li key={i}>
                <div className="flex items-baseline justify-between gap-3">
                  <Skeleton className="h-4" style={{ width: `${55 - i * 7}%` }} />
                  <Skeleton className="h-4 w-16" />
                </div>
                <Skeleton className="mt-2 h-2 rounded-full" style={{ width: `${100 - i * 22}%` }} />
                <Skeleton className="mt-2 h-3 w-14" />
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title="New students">
        <Skeleton className="mb-4 h-9 w-20" />
        <Skeleton className="h-56 w-full" />
      </Panel>

      <Panel title="Recent sales">
        <div className="space-y-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-4 rounded-xl px-3 py-3">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-4 w-40 max-w-full" />
                <Skeleton className="h-3 w-52 max-w-full" />
              </div>
              <Skeleton className="hidden h-6 w-40 rounded-full md:block" />
              <Skeleton className="hidden h-4 w-28 lg:block" />
              <Skeleton className="h-4 w-16" />
            </div>
          ))}
        </div>
      </Panel>
    </Busy>
  );
}
