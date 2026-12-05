import {
  Award,
  BadgePercent,
  BarChart3,
  BookOpen,
  Camera,
  Check,
  ChefHat,
  Dumbbell,
  FileText,
  Flame,
  Guitar,
  Headphones,
  IndianRupee,
  Languages,
  LineChart,
  Lock,
  Mail,
  MessageCircle,
  Palette,
  PlayCircle,
  Sparkles,
  Star,
  Trophy,
  Users,
  MonitorPlay,
} from "lucide-react";
import { cn } from "@/lib/utils";

// Illustrative product pieces drawn with markup, for the homepage. Everything in them is sample
// data, and they are hidden from screen readers (the sections around them say what they show).

export const TONES = {
  orange: "from-[#ff8a3d] to-[#d6420a]",
  amber: "from-[#ffc65c] to-[#f2711c]",
  rose: "from-[#ff8fa3] to-[#c2255c]",
  violet: "from-[#a78bfa] to-[#5b21b6]",
  sky: "from-[#7dd3fc] to-[#0369a1]",
  emerald: "from-[#6ee7b7] to-[#047857]",
  ink: "from-[#3a3a3a] to-[#111111]",
};

// ---- Small tiles (hero columns and the final wall) ----------------------------------------

export function CourseCover({ title, meta, price, tone = "orange", icon: Icon = BookOpen, className }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl bg-white shadow-xl shadow-black/20", className)}>
      <div className={cn("relative flex aspect-[4/3] items-end bg-gradient-to-br p-3", TONES[tone])}>
        <Icon className="absolute right-3 top-3 h-7 w-7 text-white/80" />
        <PlayCircle className="absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 text-white/90" />
        <span className="rounded-md bg-black/25 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur">{meta}</span>
      </div>
      <div className="flex items-center justify-between gap-2 p-3">
        <p className="text-[12px] font-semibold leading-tight text-slate-900">{title}</p>
        <span className="shrink-0 text-[12px] font-semibold text-slate-900">{price}</span>
      </div>
    </div>
  );
}

export function PaymentTile({ amount, method, who, className }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-2xl bg-white p-3 shadow-xl shadow-black/20", className)}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
        <IndianRupee className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-slate-900">{amount} received</p>
        <p className="truncate text-[11px] text-slate-500">
          {who} · {method}
        </p>
      </div>
    </div>
  );
}

export function StudentTile({ name, lesson, progress, tone = "amber", className }) {
  return (
    <div className={cn("rounded-2xl bg-white p-3 shadow-xl shadow-black/20", className)}>
      <div className="flex items-center gap-2.5">
        <span className={cn("h-8 w-8 shrink-0 rounded-full bg-gradient-to-br", TONES[tone])} />
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-slate-900">{name}</p>
          <p className="truncate text-[11px] text-slate-500">{lesson}</p>
        </div>
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-brand-600" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-1 text-right text-[10px] font-medium text-slate-500">{progress}% complete</p>
    </div>
  );
}

export function CertificateTile({ name, course, className }) {
  return (
    <div className={cn("rounded-2xl bg-[#fffaf3] p-3 text-center shadow-xl shadow-black/20 ring-1 ring-amber-200", className)}>
      <Award className="mx-auto h-6 w-6 text-amber-500" />
      <p className="mt-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-amber-700">Certificate</p>
      <p className="mt-1 text-[13px] font-semibold text-slate-900" style={{ fontFamily: "Georgia, serif" }}>
        {name}
      </p>
      <p className="text-[10px] text-slate-500">completed {course}</p>
    </div>
  );
}

export function PointsTile({ name, points, badge, className }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-2xl bg-white p-3 shadow-xl shadow-black/20", className)}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600">
        <Trophy className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[12px] font-semibold text-slate-900">+{points} points</p>
        <p className="truncate text-[11px] text-slate-500">
          {name} earned “{badge}”
        </p>
      </div>
    </div>
  );
}

export function QuestionTile({ name, question, className }) {
  return (
    <div className={cn("rounded-2xl bg-white p-3 shadow-xl shadow-black/20", className)}>
      <div className="flex items-center gap-2">
        <MessageCircle className="h-4 w-4 text-brand-600" />
        <p className="text-[11px] font-semibold text-slate-900">{name} asked</p>
      </div>
      <p className="mt-1.5 text-[12px] leading-snug text-slate-600">{question}</p>
      <p className="mt-2 inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
        <Check className="h-3 w-3" /> Answered
      </p>
    </div>
  );
}

export function CouponTile({ code, off, className }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-2xl bg-white p-3 shadow-xl shadow-black/20", className)}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600">
        <BadgePercent className="h-4 w-4" />
      </span>
      <div>
        <p className="font-mono text-[12px] font-semibold tracking-wide text-slate-900">{code}</p>
        <p className="text-[11px] text-slate-500">{off} off · used 38 times</p>
      </div>
    </div>
  );
}

// The tiles used by the hero columns and the final wall, in a fixed order.
export const TILES = [
  <CourseCover key="c1" title="Spoken English in 30 days" meta="32 lessons" price="₹799" tone="orange" icon={Languages} />,
  <PaymentTile key="p1" amount="₹1,499" method="UPI" who="Ananya" />,
  <StudentTile key="s1" name="Rohan" lesson="Lesson 6: Pivot tables" progress={64} tone="sky" />,
  <CourseCover key="c2" title="Yoga at home" meta="21 days" price="₹499" tone="emerald" icon={Dumbbell} />,
  <CertificateTile key="ce1" name="Meera Iyer" course="Watercolour basics" />,
  <QuestionTile key="q1" name="Kabir" question="Can I use a ₹2,000 guitar for this course?" />,
  <CourseCover key="c3" title="Guitar from zero" meta="48 lessons" price="₹1,299" tone="violet" icon={Guitar} />,
  <PointsTile key="pt1" name="Sana" points={120} badge="7-day streak" />,
  <CourseCover key="c4" title="Stock market basics" meta="Live + recorded" price="₹2,499" tone="ink" icon={LineChart} />,
  <PaymentTile key="p2" amount="₹2,999" method="Card" who="Vikram" />,
  <CourseCover key="c5" title="Home baking" meta="18 recipes" price="₹699" tone="amber" icon={ChefHat} />,
  <CouponTile key="co1" code="DIWALI20" off="20%" />,
  <StudentTile key="s2" name="Priya" lesson="Module 3: Light and shadow" progress={88} tone="rose" />,
  <CourseCover key="c6" title="Phone photography" meta="24 lessons" price="₹999" tone="sky" icon={Camera} />,
  <CertificateTile key="ce2" name="Arjun Mehta" course="Excel for jobs" />,
  <CourseCover key="c7" title="Digital art on iPad" meta="30 lessons" price="₹1,199" tone="rose" icon={Palette} />,
];

// ---- Panels for the scroll-driven tabs ----------------------------------------------------

function Window({ children, className }) {
  return (
    <div aria-hidden className={cn("overflow-hidden rounded-2xl bg-white shadow-2xl shadow-brand-900/15 ring-1 ring-black/5", className)}>
      <div className="flex items-center gap-1.5 border-b border-slate-100 px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
      </div>
      {children}
    </div>
  );
}

export function CoursesVisual() {
  const lessons = [
    { icon: PlayCircle, t: "Welcome and how to use this course", s: "Video · 4 min", done: true },
    { icon: MonitorPlay, t: "Warm-up routine", s: "YouTube · 9 min", done: true },
    { icon: FileText, t: "Practice sheet", s: "PDF", now: true },
    { icon: Headphones, t: "Listening drill", s: "Audio · 12 min" },
    { icon: Lock, t: "Module 2 unlocks in 3 days", s: "Scheduled", locked: true },
  ];
  return (
    <Window>
      <div className="grid gap-0 sm:grid-cols-[1.3fr_1fr]">
        <div className="p-4">
          <div className="flex aspect-video items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-900">
            <PlayCircle className="h-12 w-12 text-white/90" />
          </div>
          <p className="mt-3 text-sm font-semibold text-slate-900">Practice sheet</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full w-2/5 rounded-full bg-brand-600" />
          </div>
          <p className="mt-1 text-xs text-slate-500">2 of 5 lessons done</p>
        </div>
        <ul className="space-y-1 border-t border-slate-100 p-3 sm:border-l sm:border-t-0">
          {lessons.map(({ icon: Icon, t, s, done, now, locked }) => (
            <li key={t} className={cn("flex items-center gap-2.5 rounded-lg p-2", now && "bg-brand-50")}>
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                  done ? "bg-emerald-100 text-emerald-700" : locked ? "bg-slate-100 text-slate-400" : "bg-brand-100 text-brand-700"
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
              </span>
              <div className="min-w-0">
                <p className={cn("truncate text-xs font-medium", locked ? "text-slate-400" : "text-slate-800")}>{t}</p>
                <p className="text-[10px] text-slate-500">{s}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Window>
  );
}

export function CommunityVisual() {
  const board = [
    { n: "Sana", p: 1840, tone: "rose" },
    { n: "Rohan", p: 1625, tone: "sky" },
    { n: "Meera", p: 1490, tone: "emerald" },
  ];
  return (
    <Window>
      <div className="grid gap-3 p-4 sm:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          <div className="rounded-xl border border-slate-100 p-3">
            <div className="flex items-center gap-2">
              <span className="h-7 w-7 rounded-full bg-gradient-to-br from-brand-500 to-highlight" />
              <p className="text-xs font-semibold text-slate-900">
                You <span className="ml-1 rounded bg-brand-50 px-1 py-0.5 text-[9px] text-brand-700">Teacher</span>
              </p>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              This week’s challenge: record a 60-second intro in English and post it here. Best one gets a shout-out!
            </p>
            <div className="mt-2 flex gap-3 text-[10px] text-slate-500">
              <span>❤️ 48</span>
              <span>💬 23 replies</span>
            </div>
          </div>
          <div className="rounded-xl border border-slate-100 p-3">
            <p className="text-[11px] font-semibold text-slate-900">Q&A on “Lesson 4: Tenses”</p>
            <p className="mt-1 text-xs text-slate-600">When do I use “have been” instead of “had been”?</p>
            <p className="mt-2 text-[10px] font-medium text-emerald-700">✓ Answered by you · 2 h ago</p>
          </div>
        </div>
        <div className="rounded-xl bg-gradient-to-b from-amber-50 to-white p-3 ring-1 ring-amber-100">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <Trophy className="h-3.5 w-3.5 text-amber-500" /> Leaderboard
          </p>
          <ol className="mt-2 space-y-2">
            {board.map((b, i) => (
              <li key={b.n} className="flex items-center gap-2">
                <span className="w-3 text-[11px] font-semibold text-amber-600">{i + 1}</span>
                <span className={cn("h-6 w-6 rounded-full bg-gradient-to-br", TONES[b.tone])} />
                <span className="flex-1 text-xs text-slate-800">{b.n}</span>
                <span className="text-[11px] font-semibold text-slate-900">{b.p}</span>
              </li>
            ))}
          </ol>
          <div className="mt-3 flex gap-1.5">
            {[Flame, Star, Award].map((I, i) => (
              <span key={i} className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-amber-500 shadow-sm">
                <I className="h-3.5 w-3.5" />
              </span>
            ))}
          </div>
        </div>
      </div>
    </Window>
  );
}

export function PaymentsVisual() {
  return (
    <div aria-hidden className="relative grid gap-4 sm:grid-cols-2">
      <div className="rounded-2xl bg-white p-5 shadow-2xl shadow-brand-900/15 ring-1 ring-black/5">
        <p className="text-xs font-medium text-slate-500">Checkout</p>
        <p className="mt-1 text-sm font-semibold text-slate-900">Spoken English in 30 days</p>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-2xl font-semibold text-slate-900">₹639</span>
          <span className="text-xs text-slate-400 line-through">₹799</span>
          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">DIWALI20</span>
        </div>
        <div className="mt-4 space-y-2">
          {["UPI", "Debit or credit card", "Net banking"].map((m, i) => (
            <div
              key={m}
              className={cn(
                "flex items-center justify-between rounded-lg border px-3 py-2 text-xs",
                i === 0 ? "border-brand-500 bg-brand-50 font-medium text-brand-800" : "border-slate-200 text-slate-600"
              )}
            >
              {m}
              <span className={cn("h-3.5 w-3.5 rounded-full border", i === 0 ? "border-4 border-brand-600" : "border-slate-300")} />
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-lg bg-brand-600 py-2.5 text-center text-xs font-semibold text-white">Pay ₹639</div>
      </div>
      <div className="flex flex-col gap-4">
        <div className="rounded-2xl bg-white p-5 shadow-2xl shadow-brand-900/15 ring-1 ring-black/5">
          <p className="text-xs font-medium text-slate-500">Your earnings</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">₹48,260</p>
          <p className="text-[11px] text-emerald-700">₹12,940 ready to withdraw</p>
          <div className="mt-3 flex h-20 items-end gap-1.5">
            {[30, 45, 38, 60, 52, 75, 68, 90, 84, 100].map((h, i) => (
              <div key={i} className="flex-1 rounded-t bg-gradient-to-t from-brand-600 to-amber-400" style={{ height: `${h}%` }} />
            ))}
          </div>
        </div>
        <PaymentTile amount="₹639" method="UPI · access given instantly" who="Ananya" className="shadow-brand-900/15" />
      </div>
    </div>
  );
}

export function GrowthVisual() {
  const emails = [
    { t: "Purchase confirmation", s: "Sent right after payment" },
    { t: "Left at checkout", s: "A nudge to finish buying" },
    { t: "We miss you", s: "When a student goes quiet" },
    { t: "Course completed", s: "With their certificate" },
  ];
  return (
    <div aria-hidden className="grid gap-4 sm:grid-cols-[1fr_1.1fr]">
      <div className="rounded-2xl bg-white p-5 shadow-2xl shadow-brand-900/15 ring-1 ring-black/5">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
          <Users className="h-3.5 w-3.5 text-brand-600" /> Affiliates
        </p>
        <p className="mt-3 truncate rounded-lg bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-600">yourschool.in/english?ref=riya</p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            ["312", "Clicks"],
            ["41", "Sales"],
            ["₹6,150", "Earned"],
          ].map(([v, l]) => (
            <div key={l} className="rounded-lg bg-brand-50 p-2">
              <p className="text-sm font-semibold text-slate-900">{v}</p>
              <p className="text-[10px] text-slate-500">{l}</p>
            </div>
          ))}
        </div>
        <CertificateTile name="Meera Iyer" course="Spoken English" className="mt-4 shadow-md" />
      </div>
      <div className="rounded-2xl bg-white p-5 shadow-2xl shadow-brand-900/15 ring-1 ring-black/5">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
          <Mail className="h-3.5 w-3.5 text-brand-600" /> Automatic emails
        </p>
        <ul className="mt-3 space-y-2">
          {emails.map((e) => (
            <li key={e.t} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-800">{e.t}</p>
                <p className="truncate text-[10px] text-slate-500">{e.s}</p>
              </div>
              <span className="relative inline-flex h-4 w-7 shrink-0 items-center rounded-full bg-brand-600">
                <span className="absolute right-0.5 h-3 w-3 rounded-full bg-white" />
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ---- Bento card visuals -----------------------------------------------------------------

export function DripVisual() {
  const steps = [
    { t: "Module 1", s: "Unlocked on purchase", on: true },
    { t: "Module 2", s: "Unlocks after 3 days", on: true },
    { t: "Module 3", s: "Unlocks on 1 Jan" },
    { t: "Bonus", s: "Unlocks after 14 days" },
  ];
  return (
    <ol aria-hidden className="relative space-y-3 pl-6">
      <span className="absolute bottom-2 left-[9px] top-2 w-px bg-gradient-to-b from-brand-500 to-slate-200" />
      {steps.map((s) => (
        <li key={s.t} className="relative">
          <span
            className={cn(
              "absolute -left-6 top-1 flex h-[18px] w-[18px] items-center justify-center rounded-full ring-4 ring-white",
              s.on ? "bg-brand-600 text-white" : "bg-slate-200 text-slate-500"
            )}
          >
            {s.on ? <Check className="h-2.5 w-2.5" /> : <Lock className="h-2.5 w-2.5" />}
          </span>
          <p className="text-sm font-medium text-slate-900">{s.t}</p>
          <p className="text-xs text-slate-500">{s.s}</p>
        </li>
      ))}
    </ol>
  );
}

export function OffersVisual() {
  return (
    <div aria-hidden className="relative h-48 w-full max-w-sm">
      <CourseCover title="Grammar" meta="20 lessons" price="" tone="sky" className="absolute left-0 top-4 w-[46%] -rotate-6" />
      <CourseCover title="Speaking" meta="32 lessons" price="" tone="orange" className="absolute left-[27%] top-0 z-10 w-[46%]" />
      <CourseCover title="Writing" meta="16 lessons" price="" tone="violet" className="absolute right-0 top-4 w-[46%] rotate-6" />
      <div className="absolute bottom-0 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg">
        Bundle of 3 · ₹1,499 <span className="ml-1 text-slate-400 line-through">₹2,397</span>
      </div>
    </div>
  );
}

export function CouponVisual() {
  return (
    <div aria-hidden className="mx-auto w-full max-w-60 drop-shadow-xl">
      <div className="zigzag-top rotate-180" />
      <div className="bg-white px-5 py-4 text-center">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Festival offer</p>
        <p className="mt-1 text-3xl font-semibold text-brand-600">20% off</p>
        <p className="mt-2 rounded-md border border-dashed border-brand-300 bg-brand-50 py-1.5 font-mono text-sm font-semibold tracking-widest text-brand-800">
          DIWALI20
        </p>
        <p className="mt-2 text-[10px] text-slate-500">Valid till 15 Nov · 62 of 100 left</p>
      </div>
      <div className="zigzag-top" />
    </div>
  );
}

export function DashboardVisual() {
  return (
    <div aria-hidden className="rounded-xl bg-white p-4 shadow-lg ring-1 ring-black/5">
      <div className="grid grid-cols-3 gap-2">
        {[
          ["₹1.2L", "Sales this month"],
          ["384", "Students"],
          ["71%", "Finish rate"],
        ].map(([v, l]) => (
          <div key={l} className="rounded-lg bg-slate-50 p-2">
            <p className="text-sm font-semibold text-slate-900">{v}</p>
            <p className="text-[10px] leading-tight text-slate-500">{l}</p>
          </div>
        ))}
      </div>
      <svg viewBox="0 0 200 60" className="mt-3 h-16 w-full">
        <defs>
          <linearGradient id="home-dash-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#ed4c10" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#ed4c10" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0 50 L20 44 L40 46 L60 36 L80 38 L100 28 L120 30 L140 18 L160 22 L180 10 L200 6 L200 60 L0 60 Z" fill="url(#home-dash-fill)" />
        <path d="M0 50 L20 44 L40 46 L60 36 L80 38 L100 28 L120 30 L140 18 L160 22 L180 10 L200 6" fill="none" stroke="#ed4c10" strokeWidth="2" />
      </svg>
    </div>
  );
}

// ---- Example storefronts (carousel) -------------------------------------------------------

export const STOREFRONTS = [
  {
    teacher: "Fitness coach",
    school: "Strong at Home",
    course: "30-day strength program",
    price: "₹999",
    tone: "orange",
    icon: Dumbbell,
    headline: "Home workouts with weekly check-ins",
    runsOn: ["Scheduled lessons", "Community challenges", "Leaderboard"],
  },
  {
    teacher: "English teacher",
    school: "Speak Easy",
    course: "Spoken English in 30 days",
    price: "₹799",
    tone: "sky",
    icon: Languages,
    headline: "Daily speaking practice with answers to every doubt",
    runsOn: ["Q&A on every lesson", "Audio lessons", "Certificates"],
  },
  {
    teacher: "Market educator",
    school: "Sensible Investing",
    course: "Stock market basics",
    price: "₹2,499",
    tone: "ink",
    icon: BarChart3,
    headline: "From your first share to a long-term plan",
    runsOn: ["Bundles", "Affiliates", "Automatic emails"],
  },
  {
    teacher: "Home baker",
    school: "Crumb & Co.",
    course: "Breads and bakes at home",
    price: "₹699",
    tone: "amber",
    icon: ChefHat,
    headline: "Eighteen recipes, filmed step by step",
    runsOn: ["Video lessons", "PDF recipe cards", "Coupons"],
  },
  {
    teacher: "Musician",
    school: "Strum School",
    course: "Guitar from zero",
    price: "₹1,299",
    tone: "violet",
    icon: Guitar,
    headline: "Play your first song in two weeks",
    runsOn: ["Free preview lessons", "Points and badges", "Community"],
  },
  {
    teacher: "Artist",
    school: "Studio Rang",
    course: "Watercolour basics",
    price: "₹899",
    tone: "rose",
    icon: Sparkles,
    headline: "Loosen up and paint something you love",
    runsOn: ["Certificates", "Image lessons", "Storefront page"],
  },
];

export function StorefrontPhone({ store, className }) {
  const Icon = store.icon;
  return (
    <div aria-hidden className={cn("w-[230px] rounded-[2.2rem] border-[6px] border-slate-900 bg-slate-900 shadow-2xl shadow-black/25", className)}>
      <div className="overflow-hidden rounded-[1.8rem] bg-white">
        <div className={cn("relative h-24 bg-gradient-to-br", TONES[store.tone])}>
          <div className="mx-auto mt-1.5 h-1.5 w-14 rounded-full bg-black/30" />
          <Icon className="absolute right-4 top-6 h-8 w-8 text-white/70" />
          <span className="absolute -bottom-6 left-4 flex h-12 w-12 items-center justify-center rounded-full bg-white text-sm font-bold text-slate-800 shadow">
            {store.school
              .split(" ")
              .map((w) => w[0])
              .join("")
              .slice(0, 2)}
          </span>
        </div>
        <div className="px-4 pb-4 pt-8">
          <p className="text-sm font-semibold text-slate-900">{store.school}</p>
          <p className="text-[11px] text-slate-500">{store.teacher}</p>
          <div className="mt-3 overflow-hidden rounded-xl ring-1 ring-slate-100">
            <div className={cn("flex aspect-video items-center justify-center bg-gradient-to-br", TONES[store.tone])}>
              <PlayCircle className="h-8 w-8 text-white/90" />
            </div>
            <div className="flex items-center justify-between p-2.5">
              <p className="text-[11px] font-semibold leading-tight text-slate-900">{store.course}</p>
              <span className="text-[11px] font-semibold text-slate-900">{store.price}</span>
            </div>
          </div>
          <div className="mt-3 rounded-lg bg-brand-600 py-2 text-center text-[11px] font-semibold text-white">Buy now</div>
        </div>
      </div>
    </div>
  );
}
