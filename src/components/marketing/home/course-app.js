import Image from "next/image";
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Heart, Lock, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/logo-mark";

const LESSONS = [
  { title: "Introducing yourself", now: true },
  { title: "Asking simple questions", locked: true },
];

const SECTIONS = ["Everyday conversations", "English at work", "Interview practice"];

// An illustration of the lesson player: the course outline, the video and the questions under it.
export function CourseApp() {
  return (
    <div aria-hidden className="flex h-[440px] overflow-hidden rounded-3xl bg-[#f6f2ee] text-left ring-1 ring-black/10 lg:h-[calc(var(--card-h)-248px)]">
      <div className="hidden w-52 shrink-0 p-2.5 sm:block">
        <div className="h-full overflow-hidden rounded-2xl bg-white p-3">
          <p className="flex items-center gap-1 text-[10px] text-slate-500">
            <ArrowLeft className="h-3 w-3" /> Back
          </p>
          <p className="mt-2.5 text-xs font-bold text-slate-900">Spoken English Course</p>
          <p className="text-[10px] text-slate-500">From hesitant to confident.</p>
          <p className="mt-2.5 text-[10px] text-slate-600">1 of 8 lessons complete</p>
          <div className="mt-1 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full w-[12%] rounded-full bg-emerald-500" />
            </div>
            <span className="text-[10px] font-semibold text-slate-800">12%</span>
          </div>

          <div className="mt-3 overflow-hidden rounded-xl border border-slate-100">
            <div className="flex items-center justify-between p-2">
              <div>
                <p className="text-[11px] font-semibold text-slate-900">Speaking basics</p>
                <p className="text-[9px] text-slate-500">1 of 2 lessons complete</p>
              </div>
              <ChevronUp className="h-3 w-3 text-slate-400" />
            </div>
            {LESSONS.map((lesson) => (
              <div key={lesson.title} className={cn("flex items-center gap-2 p-2", lesson.now && "bg-orange-100")}>
                <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full", lesson.now ? "bg-white text-brand-500" : "bg-slate-100 text-slate-500")}>
                  <Play className="h-2.5 w-2.5 fill-current" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[10px] font-semibold text-slate-900">{lesson.title}</p>
                  <p className="text-[9px] text-slate-500">Video</p>
                </div>
                {lesson.locked && <Lock className="h-3 w-3 text-slate-700" />}
              </div>
            ))}
          </div>

          {SECTIONS.map((section) => (
            <div key={section} className="mt-2 flex items-center justify-between rounded-xl border border-slate-100 p-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-slate-600">{section}</p>
                <p className="text-[9px] text-slate-400">0 of 2 lessons complete</p>
              </div>
              <ChevronDown className="h-3 w-3 shrink-0 text-slate-400" />
            </div>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden p-4 sm:pl-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] text-slate-500">Speaking basics</p>
            <p className="truncate text-base font-bold text-slate-900">Introducing yourself</p>
          </div>
          <div className="flex gap-1.5">
            {[ChevronLeft, ChevronRight].map((Icon, i) => (
              <span key={i} className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 text-slate-500">
                <Icon className="h-3 w-3" />
              </span>
            ))}
          </div>
        </div>

        <div className="relative mt-2.5 min-h-0 flex-1 overflow-hidden rounded-2xl bg-[radial-gradient(60%_80%_at_28%_35%,#c8742c_0%,transparent_100%),linear-gradient(120deg,#2a1d17,#17110f)]">
          <Image src="/home/team/dheeraj.webp" alt="" width={640} height={800} sizes="260px" className="absolute left-1/2 top-[6%] h-[125%] w-auto max-w-none -translate-x-1/2" />
          <span className="absolute bottom-3 left-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm">
            <Play className="h-5 w-5 fill-current" />
          </span>
        </div>

        <div className="mt-2.5 flex items-center gap-4 text-[11px] text-slate-500">
          <span>Description</span>
          <span className="flex items-center gap-1">
            Resources <span className="rounded-full bg-slate-200 px-1.5 text-[9px] text-slate-700">2</span>
          </span>
          <span className="border-b-2 border-brand-500 pb-0.5 font-semibold text-slate-900">Q&A</span>
          <span className="ml-auto whitespace-nowrap rounded-full bg-brand-500 px-4 py-1.5 font-semibold text-white">Ask a question</span>
        </div>

        <div className="mt-2.5 flex gap-2">
          <span className="h-7 w-7 shrink-0 rounded-full bg-gradient-to-br from-rose-400 to-orange-400" />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-900">
              Neha G. <span className="font-normal text-slate-400">· 2 h</span>
            </p>
            <p className="text-[11px] text-slate-700">How do I stop pausing so much while I speak?</p>
            <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-500">
              <Heart className="h-3 w-3 fill-red-500 text-red-500" /> 4 <span className="ml-2">Reply</span>
            </p>
            <div className="mt-1.5 flex gap-2">
              <LogoMark className="h-6 w-6 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-slate-900">
                  Your school <span className="rounded bg-orange-100 px-1 text-[9px] font-medium text-brand-600">Teacher</span>
                </p>
                <p className="text-[11px] text-slate-700">Practise one short answer a day until it feels easy.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
