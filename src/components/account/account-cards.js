import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const cardClass = "group flex flex-col rounded-2xl border border-border bg-background p-5 sm:p-7 text-left transition hover:border-slate-300 hover:shadow-sm";

function Inside({ icon: Icon, title, description, danger, badge }) {
  return (
    <>
      <span className={cn("flex h-12 w-12 items-center justify-center rounded-full", danger ? "bg-red-50 text-red-600" : "bg-slate-100 text-slate-800")}>
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="mt-5 flex items-center justify-between gap-2">
        <span className={cn("text-xl font-semibold tracking-tight", danger && "text-red-600")}>{title}</span>
        <ChevronRight className="h-5 w-5 shrink-0 text-slate-700 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </span>
      <span className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{description}</span>
      {badge && <span className="mt-4 inline-block self-start rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{badge}</span>}
    </>
  );
}

// One card of My account (the same look as the coach's Settings cards). `external` opens in a new tab. A server
// component, so the page can hand it an icon component.
export function AccountLink({ href, external, ...props }) {
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cardClass}>
        <Inside {...props} />
      </a>
    );
  }
  return (
    <Link href={href} className={cardClass}>
      <Inside {...props} />
    </Link>
  );
}
