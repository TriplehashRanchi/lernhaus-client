import { cn } from "@/lib/utils";

// Reusable empty state for lists (courses, students, orders...).
export function EmptyState({ icon: Icon, illustration, title, description, action, className, titleClassName, descriptionClassName }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface px-6 py-14 text-center",
        className
      )}
    >
      {illustration && <div className="mb-4">{illustration}</div>}
      {Icon && !illustration && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
          <Icon className="h-6 w-6" aria-hidden />
        </div>
      )}
      <h3 className={cn("text-base font-semibold", titleClassName)}>{title}</h3>
      {description && (
        <p className={cn("mt-1 max-w-sm text-sm text-muted-foreground", descriptionClassName)}>{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
