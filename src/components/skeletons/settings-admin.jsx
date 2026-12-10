import { ArrowLeft } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// Grey placeholders for the Settings pages and the admin pages. Each copies the wrappers of its page.

// The heading of a Settings sub page (SettingsHeader): back link, title and a line of explanation.
export function SettingsHeaderSkeleton({ title, description, backLabel = "Settings" }) {
  return (
    <div>
      <span className="inline-flex items-center gap-1.5 text-sm text-slate-600">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {backLabel}
      </span>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

// A labelled form field: small label, then an input (or a taller box).
export function FieldSkeleton({ label = "w-28", height = "h-11" }) {
  return (
    <div>
      <Skeleton className={cn("h-4", label)} />
      <Skeleton className={cn("mt-2.5 w-full rounded-lg", height)} />
    </div>
  );
}

// The page title of an admin list page, shown as real text because the page renders it without data.
export function AdminTitle({ children }) {
  return <h1 className="text-2xl font-semibold tracking-tight">{children}</h1>;
}

// A table inside a bordered card: header cells then rows. `columns` lists each column's block widths (one class string per
// line of text in the cell, e.g. "w-40" or "h-5 w-40"); `min` is the table's min width, as on the page.
export function TableSkeleton({ headers, rows, columns, min = "min-w-[920px]", rowPad = "py-5" }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn("w-full text-left text-sm", min)}>
        <thead>
          <tr className="border-b border-border">
            {headers.map((w, i) => (
              <th key={i} scope="col" className={cn("py-5", i === 0 ? "px-6" : "px-4")}>
                <Skeleton className={cn("h-4", w)} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, r) => (
            <tr key={r} className="border-b border-border align-top last:border-0">
              {columns.map((lines, c) => (
                <td key={c} className={cn(rowPad, c === 0 ? "px-6" : "px-4")}>
                  <div className="space-y-2">
                    {lines.map((w, l) => (
                      <Skeleton key={l} className={cn("h-4", w)} />
                    ))}
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// An admin figure card (Stat): label and icon on one row, a big number, a hint.
export function StatCardSkeleton({ hint = true }) {
  return (
    <div className="flex flex-col gap-4 rounded-xl bg-card py-4 ring-1 ring-foreground/10">
      <div className="flex items-center justify-between px-4">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="size-4 rounded" />
      </div>
      <div className="px-4">
        <Skeleton className="h-8 w-24" />
        {hint && <Skeleton className="mt-2 h-3 w-40 max-w-full" />}
      </div>
    </div>
  );
}
