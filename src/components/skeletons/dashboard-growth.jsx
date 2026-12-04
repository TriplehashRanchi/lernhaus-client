import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

// Shared pieces of the skeletons for Affiliates, Automations, Gamification and Storefront. They copy the real
// classes of the tables, cards and bars on those pages, so the content lands where the grey shapes were.

// The same divider the real column headings use (a thin line to the left of each heading after the first).
export const divider = "relative px-4 py-4 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border";

// A table inside its rounded card. `headers` are the real, always-the-same column titles; `cell(col, row)` returns
// the grey shapes for one cell. `widths` are optional classes (like "w-36") for each heading.
export function TableSkeleton({ headers, rows = 5, minWidth = 860, cell, headPad = "py-4", rowPad = "py-4", widths = [], className, label }) {
  return (
    <div aria-label={label} className={cn("overflow-hidden rounded-2xl border border-border bg-background", className)}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm" style={{ minWidth }}>
          <thead>
            <tr className="border-b border-border text-base">
              {headers.map((h, c) => (
                <th key={h} scope="col" className={cn(c === 0 ? `px-6 ${headPad} font-semibold` : divider.replace("py-4", headPad), h === "Actions" || h === "Action" ? "text-right" : "", widths[c])}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, r) => (
              <tr key={r} className="border-b border-border last:border-0">
                {headers.map((h, c) => (
                  <td key={h} className={c === 0 ? `px-6 ${rowPad}` : `px-4 ${rowPad}`}>
                    {cell(c, r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// A wide text block whose width varies a little from row to row, so a column does not look stamped.
export const w = (r, base = 55, spread = 35, step = 17) => `${base + ((r * step) % spread)}%`;

// The 48px search field with its magnifier.
export function SearchBoxSkeleton({ className }) {
  return <Skeleton className={cn("h-12 rounded-lg", className)} />;
}

// A name over an email, as in the first columns of the tables.
export function PersonCell({ r, avatar = false }) {
  return (
    <div className="flex items-center gap-3">
      {avatar && <Skeleton className="size-9 shrink-0 rounded-full" />}
      <div className="w-full space-y-2">
        <Skeleton className="h-4" style={{ width: w(r, 50, 30) }} />
        {!avatar && <Skeleton className="h-3.5" style={{ width: w(r + 2, 60, 30, 13) }} />}
      </div>
    </div>
  );
}

// The on/off switch, 44 x 24.
export function SwitchSkeleton({ className }) {
  return <Skeleton className={cn("h-6 w-11 rounded-full", className)} />;
}

// The 40px square button of the tables.
export function SquareButtonSkeleton() {
  return <Skeleton className="size-10 rounded-lg" />;
}
