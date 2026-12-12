"use client";

import { useRef, useState } from "react";
import { LessonComments } from "@/components/comments/lesson-comments";
import { LessonQnA } from "@/components/qna/lesson-qna";
import { cn } from "@/lib/utils";

// The bar under a lesson (title, tabs, the complete button) and what the chosen tab shows below it.
// `description` and `resources` are made on the server (the text is cleaned and the download links are
// signed there). The tabs always show (the comments are not in the creator's preview). Comments sit under the
// description, so the page opens there unless only the resources have something.
export function LessonTabs({ lessonId, title, description, resourceCount, resources, action, showComments = true }) {
  const [tab, setTab] = useState(!description && resourceCount ? "resources" : "description");
  const bar = useRef(null);
  const tabs = [
    { id: "description", label: "Description" },
    { id: "resources", label: resourceCount ? `Resources (${resourceCount})` : "Resources" },
    { id: "qna", label: "QnA" },
  ];

  function show(id) {
    setTab(id);
    // Bring the tab's content up under the bar.
    bar.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <>
      <div ref={bar} className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 border-y border-slate-200 bg-background px-4">
        <h1 className="min-w-0 flex-1 basis-60 py-3 text-lg font-semibold leading-snug tracking-tight text-slate-900 max-sm:line-clamp-2 sm:truncate sm:py-4 sm:text-2xl" title={title}>
          {title}
        </h1>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div role="tablist" aria-label="About this lesson" className="flex gap-5 self-stretch sm:gap-6">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`lesson-tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls="lesson-tab-panel"
                onClick={() => show(t.id)}
                className={cn("border-b-4 pb-2.5 pt-3 text-[15px] font-semibold transition sm:pb-3 sm:pt-4 sm:text-base", tab === t.id ? "border-slate-800 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800")}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="py-2.5 max-sm:hidden sm:py-3">{action}</div>
        </div>
      </div>
      <div id="lesson-tab-panel" role="tabpanel" aria-labelledby={`lesson-tab-${tab}`} className="min-h-[60vh] shrink-0 bg-surface px-4 py-4 sm:py-6">
        {/* Every tab has the same comfortable reading width. */}
        <div className="mx-auto w-full max-w-4xl">
          {tab === "description" && (
            <>
              {description ?? <p className="py-6 text-center text-sm text-slate-500">No description for this chapter yet.</p>}
              {/* Not in the creator's preview. */}
              {showComments && <LessonComments key={lessonId} lessonId={lessonId} />}
            </>
          )}
          {tab === "resources" && (resources ?? <p className="py-6 text-center text-sm text-slate-500">No resources for this chapter yet.</p>)}
          {tab === "qna" && <LessonQnA lessonId={lessonId} />}
        </div>
      </div>
    </>
  );
}
