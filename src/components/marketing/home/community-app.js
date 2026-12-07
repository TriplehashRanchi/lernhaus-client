import Image from "next/image";
import {
  ChevronDown,
  Compass,
  Image as ImageIcon,
  Info,
  MessageSquare,
  PlayCircle,
  Plus,
  Smile,
  Trophy,
} from "lucide-react";
import { cn } from "@/lib/utils";

const GROUPS = [
  { title: "Learn and practise", items: [["📘", "Spoken English"], ["✍️", "Grammar"]] },
  { title: "Community", items: [["📣", "Announcements"], ["🏆", "Achievements"]] },
];

const BOARD = [
  ["Sana Shaikh", "2,010"],
  ["Rohan Das", "1,890"],
  ["Meera Iyer", "1,715"],
  ["Kabir Khan", "1,640"],
  ["Priya Nair", "1,555"],
  ["Arjun Mehta", "1,240"],
  ["Neha Gupta", "1,180"],
  ["Vikram Rao", "950"],
];

const PODIUM = [
  ["bg-amber-100", "bg-amber-400 text-white"],
  ["bg-indigo-100", "bg-indigo-400 text-white"],
  ["bg-orange-100", "bg-orange-400 text-white"],
];

// An illustration of a school's community: channels, the feed and the leaderboard.
export function CommunityApp() {
  return (
    <div aria-hidden className="flex h-[440px] overflow-hidden lg:h-[calc(var(--card-h)-248px)] rounded-3xl bg-[#f6f2ee] text-left ring-1 ring-black/10">
      <div className="hidden w-36 shrink-0 flex-col bg-white p-3 sm:flex">
        <p className="text-sm font-bold text-slate-900">Community</p>
        <span className="mt-3 flex h-8 items-center justify-center gap-1 rounded-full bg-brand-500 text-xs font-semibold text-white">
          <Plus className="h-3.5 w-3.5" /> Create
        </span>
        <p className="mt-3 flex items-center gap-2 rounded-lg bg-orange-100 px-2 py-1.5 text-xs font-semibold text-brand-600">
          <Compass className="h-3.5 w-3.5" /> Feed
        </p>
        <p className="mt-1 flex items-center gap-2 px-2 py-1.5 text-xs text-slate-700">
          <MessageSquare className="h-3.5 w-3.5" /> Messages
          <span className="ml-auto rounded-full bg-red-500 px-1.5 text-[9px] font-bold text-white">2</span>
        </p>
        {GROUPS.map((group) => (
          <div key={group.title} className="mt-3 border-t border-slate-100 pt-2">
            <p className="flex items-center justify-between px-1 text-[9px] font-semibold uppercase tracking-wide text-slate-400">
              {group.title} <ChevronDown className="h-3 w-3" />
            </p>
            {group.items.map(([emoji, name]) => (
              <p key={name} className="mt-1.5 flex items-center gap-1.5 truncate px-1 text-[11px] text-slate-700">
                <span>{emoji}</span> {name}
              </p>
            ))}
          </div>
        ))}
      </div>

      <div className="min-w-0 flex-1 space-y-2.5 overflow-hidden p-3">
        <div className="relative h-32 overflow-hidden rounded-2xl bg-gradient-to-br from-[#2b1608] via-[#5a2a10] to-[#c2570f] xl:h-36">
          <div className="relative z-10 flex h-full max-w-[55%] flex-col justify-center pl-4">
            <p className="text-lg font-bold leading-tight text-white xl:text-xl">
              Learn. Practise. <span className="text-amber-300">Speak up.</span>
            </p>
            <p className="mt-1.5 text-[10px] text-white/70">Daily challenges and feedback from your teacher.</p>
          </div>
          <Image src="/home/team/kunal-s.webp" alt="" width={640} height={800} sizes="180px" className="absolute -bottom-11 right-3 h-[125%] w-auto max-w-none" />
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white p-2.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-brand-600 text-white">
            <PlayCircle className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] font-bold uppercase text-brand-600">New today</p>
            <p className="truncate text-xs font-semibold text-slate-900">Lesson 9: Talking about your work</p>
            <p className="text-[10px] text-slate-500">Video · 14 min</p>
          </div>
          <span className="rounded-full bg-brand-500 px-3 py-1.5 text-[11px] font-semibold text-white">Watch</span>
        </div>

        <div className="flex items-center gap-2.5 rounded-2xl border-2 border-brand-500 bg-white p-2.5">
          <span className="h-8 w-8 shrink-0 rounded-full bg-gradient-to-br from-sky-400 to-indigo-500" />
          <p className="min-w-0 flex-1 truncate text-xs text-slate-400">Share something with the community…</p>
          <ImageIcon className="h-4 w-4 text-emerald-500" />
          <PlayCircle className="h-4 w-4 text-red-400" />
          <Smile className="h-4 w-4 text-amber-500" />
        </div>

        <div className="rounded-2xl bg-white p-3">
          <div className="flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-full bg-gradient-to-br from-rose-400 to-orange-400" />
            <div>
              <p className="text-xs font-semibold text-slate-900">Meera Iyer</p>
              <p className="text-[10px] text-slate-500">2 d · Spoken English</p>
            </div>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-700">
            Recorded my 60-second introduction today. I was nervous, but it got easier on the third try!
          </p>
          <div className="mt-2 flex gap-3 text-[10px] text-slate-500">
            <span>❤️ 48</span>
            <span>💬 23 replies</span>
          </div>
        </div>
      </div>

      <div className="hidden w-44 shrink-0 p-3 pl-0 md:block">
        <div className="h-full overflow-hidden rounded-2xl bg-white p-2">
          <p className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <Trophy className="h-3.5 w-3.5" /> Leaderboard <Info className="ml-auto h-3 w-3 text-slate-400" />
          </p>
          <div className="mt-2 grid grid-cols-3 rounded-full bg-slate-100 p-0.5 text-center text-[9px] font-semibold text-slate-500">
            <span className="rounded-full bg-white py-0.5 text-slate-900 shadow-sm">All time</span>
            <span className="py-0.5">Week</span>
            <span className="py-0.5">Month</span>
          </div>
          <ol className="mt-2 space-y-1.5">
            {BOARD.map(([name, points], i) => (
              <li key={name} className={cn("flex items-center gap-1.5 rounded-full p-1 pr-2", PODIUM[i]?.[0] ?? "ring-1 ring-slate-100")}>
                <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold", PODIUM[i]?.[1] ?? "bg-slate-100 text-slate-600")}>
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-[10px] text-slate-800">{name}</span>
                <span className="text-[9px] font-semibold text-slate-900">{points}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
