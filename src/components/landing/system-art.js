import { BadgeCheck, Bell, Check, Copy, Flame, Heart, Link2, Lock, Mail, MessageCircle, MousePointer2, Play, Tag, Trophy, Video } from "lucide-react";
import { cn } from "@/lib/utils";

// Small drawn previews for the "six systems" cards. They are illustrations with sample names and numbers,
// not screenshots and not real customers. Each one loops a few seconds of motion (the lp-a-* classes in
// globals.css), so it plays like a short clip; the motion is switched off for people who ask for less of it.

const PANEL = "rounded-2xl border border-white/10 bg-[#1b1512] shadow-xl shadow-black/40";

function Avatar({ children, className }) {
  return <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-brand-600 text-xs font-bold text-white", className)}>{children}</span>;
}

function Pill({ children, className }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-400/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300", className)}>{children}</span>;
}

export function CheckoutArt() {
  return (
    <div className={cn(PANEL, "w-60 p-4")}>
      <Pill className="lp-a-seq"><Tag className="size-3" /> Coupon applied</Pill>
      <p className="mt-3 text-sm font-semibold text-white">Photography Foundations</p>
      <p className="mt-1 text-2xl font-extrabold text-white">₹1,499 <span className="text-sm font-medium text-white/40 line-through">₹1,999</span></p>
      <div className="mt-3 flex gap-1.5">
        {["UPI", "Cards", "Net banking"].map((m, i) => (
          <span key={m} className={cn("rounded-md border px-2 py-0.5 text-[10px] font-semibold", i === 0 ? "border-amber-400/60 text-amber-300" : "border-white/15 text-white/60")}>{m}</span>
        ))}
      </div>
      <div className="lp-a-press relative mt-3 h-9 overflow-hidden rounded-full bg-gradient-to-r from-amber-400 to-brand-600 text-sm font-semibold text-white">
        <span className="lp-a-late-out absolute inset-0 flex items-center justify-center gap-1.5">
          <Lock className="size-3.5" /> Pay ₹1,499
        </span>
        <span className="lp-a-late-in absolute inset-0 flex items-center justify-center gap-1.5 bg-emerald-500">
          <Check className="size-4" strokeWidth={3} /> Paid
        </span>
        <MousePointer2 className="lp-a-cursor absolute left-[62%] top-1/2 size-4 fill-white text-black" />
      </div>
    </div>
  );
}

export function CourseArt() {
  const lessons = [
    { title: "1. Welcome", done: true },
    { title: "2. Light and exposure", done: true },
    { title: "3. Composition", now: true },
    { title: "4. Editing basics", lock: "Unlocks in 3 days" },
  ];
  return (
    <div className={cn(PANEL, "w-64 p-4")}>
      <div className="flex items-center justify-between text-xs text-white/60">
        <span className="font-semibold text-white">Your progress</span>
        <span>2 of 4 lessons</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="lp-a-grow h-full w-1/2 rounded-full bg-gradient-to-r from-amber-400 to-brand-600" style={{ "--from": "50%", "--to": "75%" }} />
      </div>
      <ul className="mt-3 space-y-1.5">
        {lessons.map((l) => (
          <li key={l.title} className={cn("flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs", l.now ? "border border-amber-400/50 bg-amber-400/10 text-white" : "text-white/70")}>
            <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full", l.done ? "bg-emerald-500/20 text-emerald-400" : l.now ? "bg-amber-400 text-black" : "bg-white/10 text-white/50")}>
              {l.done ? <Check className="size-3" strokeWidth={3} /> : l.now ? <Play className="lp-a-beat size-2.5 fill-current" /> : <Lock className="size-2.5" />}
            </span>
            <span className="flex-1 truncate">{l.title}</span>
            {l.lock && <span className="text-[10px] text-white/40">{l.lock}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CommunityArt() {
  return (
    <div className="relative mt-8 w-64">
      <div className={cn(PANEL, "lp-a-bob absolute inset-x-6 -top-7 flex items-center justify-between px-3 py-2 text-xs opacity-70")}>
        <span className="flex items-center gap-2 font-semibold text-white"><Trophy className="size-3.5 text-amber-300" /> Leaderboard</span>
        <span className="font-bold text-amber-300">2,140 pts</span>
      </div>
      <div className={cn(PANEL, "relative p-4")}>
        <div className="flex items-center gap-2.5">
          <Avatar>RS</Avatar>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white">Riya S.</p>
            <p className="text-[11px] text-white/50">in #wins</p>
          </div>
          <Pill><Flame className="size-3" /> 18 days</Pill>
        </div>
        <p className="mt-3 text-sm text-white">Finished module 3 today. Two more to go!</p>
        <div className="mt-3 flex items-center gap-4 text-xs text-white/50">
          <span className="flex items-center gap-1"><Heart className="lp-a-beat size-3.5 fill-red-500 text-red-500" /> 42</span>
          <span className="flex items-center gap-1"><MessageCircle className="size-3.5" /> 8</span>
          <Pill className="lp-a-float ml-auto">+10 pts</Pill>
        </div>
      </div>
    </div>
  );
}

export function WorkshopArt() {
  return (
    <div className="relative w-64">
      <div className={cn(PANEL, "p-4")}>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-400">
            <span className="lp-a-beat size-1.5 rounded-full bg-red-500" /> Live on Zoom
          </span>
          <span className="text-[11px] text-white/50">Sat, 7:00 PM</span>
        </div>
        <p className="mt-3 text-sm font-semibold text-white">Portrait lighting masterclass</p>
        <p className="mt-0.5 text-[11px] text-white/50">90 minutes · with Q&amp;A</p>
        <div className="mt-3 flex items-center">
          {["RS", "AK", "PM"].map((n, i) => (
            <Avatar key={n} className={cn("size-7 border-2 border-[#1b1512] text-[10px]", i > 0 && "-ml-2")}>{n}</Avatar>
          ))}
          <span className="ml-2 text-[11px] text-white/60">38 registered</span>
        </div>
        <div className="lp-a-press mt-3 flex h-9 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 to-brand-600 text-sm font-semibold text-white">
          <Video className="size-4" /> Join workshop
        </div>
      </div>
      <div className={cn(PANEL, "lp-a-toast absolute -right-6 -top-5 flex items-center gap-2 px-3 py-2")}>
        <Bell className="size-4 text-amber-300" />
        <span className="text-[11px] font-semibold text-white">Reminder sent to 38</span>
      </div>
    </div>
  );
}

export function GrowArt() {
  return (
    <div className="w-64 space-y-2">
      <div className={cn(PANEL, "lp-a-toast flex items-center gap-2 px-3 py-2")}>
        <Avatar className="size-6 text-[9px]">MI</Avatar>
        <span className="flex-1 truncate text-[11px] text-white"><b>Meera</b> bought via Aman</span>
        <span className="text-[11px] font-bold text-amber-300">+₹300</span>
      </div>
      <div className={cn(PANEL, "p-3.5")}>
        <div className="flex items-center gap-2.5">
          <Avatar>AK</Avatar>
          <div>
            <p className="text-sm font-semibold text-white">Aman K.</p>
            <p className="text-[10px] text-white/50">Affiliate</p>
          </div>
          <Pill className="lp-a-float ml-auto">3 sales</Pill>
        </div>
        <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11px] text-white/80">
          <Link2 className="size-3.5 text-amber-300" />
          <span className="flex-1 truncate">yourschool.in/?ref=aman</span>
          <Copy className="size-3.5 text-white/40" />
        </div>
      </div>
      <div className={cn(PANEL, "lp-a-seq flex items-center gap-2.5 px-3 py-2")} style={{ "--d": "1.2s" }}>
        <Avatar className="size-6 text-[9px]">SJ</Avatar>
        <span className="flex-1 truncate text-[11px] text-white">Sara J. · new lead</span>
        <span className="rounded-full border border-amber-400/50 bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">Follow up today</span>
      </div>
    </div>
  );
}

// The phone app with the messages that go out without anyone pressing send. WhatsApp is not switched on for
// AcademyPilot yet, so it is shown as coming soon.
export function AutomateArt() {
  const notes = [
    { Icon: Mail, text: "Welcome email", state: "Sent" },
    { Icon: Bell, text: "Class reminder", state: "Sent" },
    { Icon: MessageCircle, text: "WhatsApp", state: "Soon" },
  ];
  return (
    <div className="flex items-center gap-3">
      <div className="w-32 shrink-0 rounded-[1.4rem] border-4 border-[#2a211c] bg-[#14100d] p-2.5 shadow-xl shadow-black/50">
        <div className="mx-auto mb-2.5 h-1 w-8 rounded-full bg-white/20" />
        <p className="text-[10px] font-semibold text-white">My courses</p>
        <div className="mt-1.5 rounded-lg bg-gradient-to-br from-brand-600/60 to-amber-500/40 p-2">
          <p className="text-[10px] font-semibold leading-tight text-white">Photography Foundations</p>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-black/30"><div className="lp-a-grow h-full w-2/3 rounded-full bg-white" style={{ "--from": "40%", "--to": "68%" }} /></div>
        </div>
        <div className="mt-2 flex h-6 items-center justify-center gap-1 rounded-full bg-white text-[9px] font-bold text-black">
          <Play className="size-2 fill-current" /> Continue
        </div>
        <div className="mt-2 flex items-center gap-1 text-[9px] font-semibold text-amber-300">
          <BadgeCheck className="size-3" /> Certificate earned
        </div>
      </div>
      <div className="w-44 space-y-1.5">
        {notes.map((n, i) => (
          <div key={n.text} className={cn(PANEL, "lp-a-seq flex items-center gap-2 px-2.5 py-2")} style={{ "--d": `${i * 0.9}s` }}>
            <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-amber-400/15 text-amber-300"><n.Icon className="size-3.5" /></span>
            <span className="flex-1 truncate text-[11px] font-semibold text-white">{n.text}</span>
            {n.state === "Soon" ? (
              <span className="rounded-full border border-amber-400/50 px-1.5 text-[9px] font-semibold text-amber-300">Soon</span>
            ) : (
              <Check className="size-3.5 text-emerald-400" strokeWidth={3} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
