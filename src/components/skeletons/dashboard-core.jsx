import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// Pieces shared by the loading skeletons of the main dashboard pages (home, courses, offers, orders, students,
// earnings, coupons, certificates). Each copies the markup of the real page so nothing jumps when it arrives.

const divider = "relative px-4 py-5 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border";

// A bordered figure tile (label is static text on the page, the number is data).
export function StatTileSkeleton({ label, hint = false }) {
  return (
    <div className="rounded-2xl border border-border bg-background p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <Skeleton className="mt-2 h-8 w-28" />
      {hint && <Skeleton className="mt-2 h-3 w-40 max-w-full" />}
    </div>
  );
}

// The big search box inside a table card.
export function SearchBarSkeleton({ className = "px-6 pb-5 pt-6" }) {
  return (
    <div className={className}>
      <Skeleton className="h-12 w-full rounded-lg" />
    </div>
  );
}

// A table in a rounded card. `columns`: [{ label?, width, head? ("static label" or null) }]. A column renders its
// label as real text when given; `cell(row, col)` returns the placeholder for one cell.
export function TableCardSkeleton({ columns, rows = 6, cell, minWidth = 860, top, bottom, title, headSize = "text-base", headPad = "py-5", rowPad = "py-5" }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-background">
      {title && <h2 className="px-6 pb-4 pt-6 text-lg font-semibold">{title}</h2>}
      {top}
      <div className={cn("overflow-x-auto", (top || title) && "border-t border-border")}>
        <table className="w-full text-left text-sm" style={{ minWidth }}>
          <thead>
            <tr className={cn("border-b border-border", headSize)}>
              {columns.map((c, i) => (
                <th key={i} scope="col" className={cn(i === 0 ? `px-6 ${headPad} font-semibold` : headPad === "py-5" ? divider : `px-4 ${headPad} font-semibold`, c.right && "text-right")}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, r) => (
              <tr key={r} className="border-b border-border last:border-0">
                {columns.map((c, i) => (
                  <td key={i} className={cn(i === 0 ? "px-6" : "px-4", rowPad, "align-middle", c.right && "text-right")}>
                    {cell(r, c, i)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {bottom}
    </div>
  );
}

// A pill like the status badges.
export function PillSkeleton({ className }) {
  return <Skeleton className={cn("h-6 w-20 rounded-full", className)} />;
}

// Vary widths a little so rows do not look cloned.
export const wide = (r, base = 60, span = 30, step = 17) => `${base + ((r * step) % span)}%`;
