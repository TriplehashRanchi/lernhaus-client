"use client";

import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { ArrowLeft, ClipboardList, Clock, Eye, FileText, ListPlus, MessageCircle, MessageCircleQuestion } from "lucide-react";
import { setCourseStatus } from "@/app/dashboard/courses/actions";
import { Curriculum } from "@/components/courses/curriculum";
import { CourseInfo } from "@/components/courses/course-info";
import { Drip } from "@/components/courses/drip";
import { CourseSubmissions } from "@/components/assignments/submissions";
import { CourseComments } from "@/components/comments/course-comments";
import { CourseQuestions } from "@/components/qna/course-questions";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "curriculum", label: "Curriculum", icon: ListPlus },
  { id: "information", label: "Information", icon: FileText },
  { id: "drip", label: "Drip", icon: Clock },
  { id: "assignments", label: "Assignments", icon: ClipboardList },
  { id: "comments", label: "Comments", icon: MessageCircle },
  { id: "qna", label: "QnA", icon: MessageCircleQuestion },
];
const statusVariant = { DRAFT: "secondary", PUBLISHED: "default", ARCHIVED: "outline" };
const statusLabel = { DRAFT: "Draft", PUBLISHED: "Published", ARCHIVED: "Archived" };

export function CourseEditor({ course, modules, offers, unanswered = 0, unreadComments = 0, toReview = 0 }) {
  const [unmarked, setUnmarked] = useState(toReview); // written answers waiting to be marked
  const [unread, setUnread] = useState(unreadComments); // comments the creator has not read
  const [waiting, setWaiting] = useState(unanswered); // questions without the creator's reply
  const router = useRouter();
  const content = useRef(null); // the right side, the only part that scrolls
  const [tab, setTab] = useState("curriculum");
  const [pending, startTransition] = useTransition();
  const [blocked, setBlocked] = useState({ items: [], sig: "" });
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const status = course.status;
  // Hide the "before you can publish" list as soon as the course changes, so it never goes stale.
  const lessonCount = modules.reduce((n, m) => n + m.lessons.length, 0);
  const sig = [lessonCount, course.offerIds.length, course.description, course.title].join("|");
  const blockers = blocked.sig === sig ? blocked.items : [];

  function changeStatus(next) {
    setBlocked({ items: [], sig });
    startTransition(async () => {
      try {
        const res = await setCourseStatus(course.id, next);
        if (!res?.ok) {
          if (res?.blockers) setBlocked({ items: res.blockers, sig });
          toast.error(res?.error ?? "Could not change the status.");
          return;
        }
        toast.success(
          next === "PUBLISHED" ? "Course published" : next === "ARCHIVED" ? "Course archived" : "Course moved to drafts"
        );
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  const busy = pending || !hydrated;

  return (
    // The page is exactly one screen tall: the header and the section list stay, the content scrolls.
    <div className="flex h-dvh flex-col overflow-hidden bg-surface">
      <header className="z-40 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-background px-4 sm:px-6">
        <Link
          href="/dashboard/courses"
          aria-label="Back to courses"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-muted hover:bg-border"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{course.title}</h1>
        {/* A new tab, so unsaved edits and running uploads in this editor are kept. Icon only on a phone. */}
        <Link
          href={`/dashboard/courses/${course.id}/preview`}
          target="_blank"
          rel="noopener"
          aria-label="View as student (opens in a new tab)"
          title="View as student"
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          <Eye aria-hidden /> <span className="hidden sm:inline">View as student</span>
        </Link>
        <Badge variant={statusVariant[status]}>{statusLabel[status]}</Badge>
        {status === "PUBLISHED" && (
          <Button variant="outline" size="lg" disabled={busy} onClick={() => changeStatus("DRAFT")}>
            Unpublish
          </Button>
        )}
        {status === "DRAFT" && (
          <Button size="lg" disabled={busy} onClick={() => changeStatus("PUBLISHED")}>
            Publish
          </Button>
        )}
        {status === "ARCHIVED" && (
          <Button variant="outline" size="lg" disabled={busy} onClick={() => changeStatus("DRAFT")}>
            Restore
          </Button>
        )}
        {status !== "ARCHIVED" && (
          <Button variant="ghost" size="lg" disabled={busy} onClick={() => changeStatus("ARCHIVED")}>
            Archive
          </Button>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <nav
          aria-label="Course sections"
          role="tablist"
          className="flex shrink-0 gap-1 overflow-x-auto border-b border-border bg-background p-2 md:w-96 md:flex-col md:overflow-y-auto md:border-b-0 md:border-r md:p-4"
        >
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => {
                setTab(id);
                content.current?.scrollTo(0, 0);
              }}
              className={cn(
                "flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold transition",
                tab === id ? "bg-brand-50 text-brand-700" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <span
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full",
                  tab === id ? "bg-primary text-white" : "bg-muted"
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              {label}
              {id === "assignments" && unmarked > 0 && (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">
                  {unmarked}
                  <span className="sr-only"> to mark</span>
                </span>
              )}
              {id === "comments" && unread > 0 && (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">
                  {unread}
                  <span className="sr-only"> unread</span>
                </span>
              )}
              {id === "qna" && waiting > 0 && (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">
                  {waiting}
                  <span className="sr-only"> unanswered</span>
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* `relative` keeps hidden file inputs inside this box; without it they stretch the whole page. */}
        <main ref={content} className="relative min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          <div className="mx-auto w-full">
            {blockers.length > 0 && (
              <div role="alert" className="mb-6 rounded-xl border border-highlight/40 bg-highlight/10 p-4 text-sm">
                <p className="font-medium">Before you can publish:</p>
                <ul className="mt-1 list-disc pl-5">
                  {blockers.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
            )}
            {/* Every tab stays mounted so unsaved edits survive switching tabs. */}
            <div hidden={tab !== "curriculum"}>
              <Curriculum courseId={course.id} modules={modules} />
            </div>
            <div hidden={tab !== "information"}>
              <CourseInfo course={course} offers={offers} hydrated={hydrated} />
            </div>
            <div hidden={tab !== "drip"}>
              <Drip courseId={course.id} dripType={course.dripType} modules={modules} hydrated={hydrated} />
            </div>
            {/* Loaded only once opened. */}
            {tab === "assignments" && <CourseSubmissions courseId={course.id} onToReview={setUnmarked} />}
            {tab === "comments" && <CourseComments courseId={course.id} onUnread={setUnread} />}
            {tab === "qna" && <CourseQuestions courseId={course.id} onUnanswered={setWaiting} />}
          </div>
        </main>
      </div>
    </div>
  );
}
