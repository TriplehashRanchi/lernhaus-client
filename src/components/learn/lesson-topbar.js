"use client";

import Link from "next/link";
import { ArrowLeft, CirclePlay } from "lucide-react";
import { TextLogo } from "@/components/logo";
import { AccountMenu } from "@/components/learn/topbar";

// The bar of a lesson page: back to the course, the logo, the course name, how far the student is, and the account menu.
export function LessonTopbar({ backHref, courseTitle, done, total }) {
  return (
    <header className="sticky top-0 z-40 flex h-[73px] shrink-0 items-center justify-between gap-3 border-b border-border bg-background px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-4">
        <Link
          href={backHref}
          aria-label="Back to the course"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 outline-none transition hover:bg-slate-200/60 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </Link>
        <TextLogo className="hidden h-8 shrink-0 sm:block" />
        <span aria-hidden className="hidden h-8 w-px shrink-0 bg-border sm:block" />
        <h1 className="min-w-0 truncate text-base font-semibold text-slate-900 sm:text-lg" title={courseTitle}>
          {courseTitle}
        </h1>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span className="inline-flex h-11 items-center gap-2 rounded-xl bg-slate-100 px-4 text-sm font-medium text-slate-700">
          <CirclePlay className="h-5 w-5 text-slate-600" aria-hidden />
          <span className="tabular-nums">
            {done} of {total}
            <span className="hidden sm:inline"> complete</span>
          </span>
        </span>
        <AccountMenu />
      </div>
    </header>
  );
}
