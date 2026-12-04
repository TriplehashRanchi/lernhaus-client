"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Eye } from "lucide-react";

// The bar above the creator's "View as student" pages. It is as tall as the student top bar (72px and a
// border), so the lesson player, which sits below a 73px bar on large screens, fits the same way.
export function PreviewBar() {
  const { id } = useParams();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="flex h-[72px] items-center justify-between gap-4 px-4 sm:px-6">
        <p className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-900">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Eye className="h-5 w-5" aria-hidden />
          </span>
          <span className="truncate">Student preview</span>
          <span className="hidden truncate font-normal text-slate-500 sm:inline">· Nothing you do here is saved</span>
        </p>
        <Link
          href={`/dashboard/courses/${id}`}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-border bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to editor
        </Link>
      </div>
    </header>
  );
}
