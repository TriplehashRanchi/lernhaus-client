import { BarChart3, BookOpen, Check, IndianRupee, PlayCircle, Users } from "lucide-react";

// Illustrative product mockups drawn with markup. All content is sample data.

export function PhoneMockup({ className = "" }) {
  return (
    <div
      aria-hidden
      className={`mx-auto w-[260px] rounded-[2.5rem] border-[7px] border-slate-900 bg-slate-900 shadow-2xl shadow-brand-900/30 ${className}`}
    >
      <div className="overflow-hidden rounded-[2rem] bg-white">
        <div className="mx-auto mt-2 h-1.5 w-16 rounded-full bg-slate-200" />
        <div className="p-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-full bg-gradient-to-br from-brand-500 to-highlight" />
            <div>
              <p className="text-sm font-semibold">Sample Creator</p>
              <p className="text-xs text-muted-foreground">Fitness coach</p>
            </div>
          </div>
          <div className="mt-4 flex aspect-video items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-900">
            <PlayCircle className="h-10 w-10 text-white/90" />
          </div>
          <p className="mt-3 text-sm font-semibold">30-day strength program</p>
          <p className="text-xs text-muted-foreground">24 lessons · lifetime access</p>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-lg font-semibold">₹999</span>
            <span className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white">
              Buy now
            </span>
          </div>
          <div className="mt-3 flex gap-1.5">
            {["UPI", "Cards", "Net banking"].map((m) => (
              <span key={m} className="rounded-md bg-muted px-2 py-1 text-[10px] font-medium text-muted-foreground">
                {m}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function FloatingCard({ icon: Icon, title, text, className = "", tone = "brand" }) {
  const tones = {
    brand: "bg-brand-50 text-brand-600",
    green: "bg-green-50 text-green-600",
    amber: "bg-amber-50 text-amber-600",
  };
  return (
    <div
      aria-hidden
      className={`flex items-center gap-3 rounded-xl border border-border bg-white/95 px-4 py-3 shadow-xl shadow-brand-900/10 backdrop-blur ${className}`}
    >
      <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${tones[tone]}`}>
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-sm font-semibold leading-tight">{title}</p>
        <p className="text-xs text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}

export function DashboardMockup() {
  const bars = [35, 52, 44, 70, 58, 86, 74];
  return (
    <div aria-hidden className="rounded-2xl border border-border bg-white p-5 shadow-xl shadow-brand-900/10">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">Sales overview</p>
        <span className="rounded-md bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700">Last 7 days</span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        {[
          { l: "Revenue", v: "₹24,950", i: IndianRupee },
          { l: "Students", v: "48", i: Users },
          { l: "Courses", v: "3", i: BookOpen },
        ].map(({ l, v, i: Icon }) => (
          <div key={l} className="rounded-xl bg-surface p-3">
            <Icon className="h-4 w-4 text-brand-600" />
            <p className="mt-2 text-base font-semibold">{v}</p>
            <p className="text-xs text-muted-foreground">{l}</p>
          </div>
        ))}
      </div>
      <div className="mt-5 flex h-28 items-end gap-2">
        {bars.map((h, i) => (
          <div key={i} className="flex-1 rounded-t-md bg-gradient-to-t from-brand-600 to-brand-500" style={{ height: `${h}%` }} />
        ))}
      </div>
    </div>
  );
}

export function PlayerMockup() {
  const lessons = [
    { t: "Welcome and setup", done: true },
    { t: "Your first workout", done: true },
    { t: "Nutrition basics", done: false },
    { t: "Progress check-in", done: false },
  ];
  return (
    <div aria-hidden className="overflow-hidden rounded-2xl border border-border bg-white shadow-xl shadow-brand-900/10">
      <div className="flex aspect-video items-center justify-center bg-gradient-to-br from-brand-700 to-slate-900">
        <PlayCircle className="h-14 w-14 text-white/90" />
      </div>
      <div className="p-4">
        <div className="h-1.5 rounded-full bg-muted">
          <div className="h-1.5 w-1/2 rounded-full bg-brand-500" />
        </div>
        <ul className="mt-4 space-y-2">
          {lessons.map((l) => (
            <li key={l.t} className="flex items-center gap-3 text-sm">
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full ${
                  l.done ? "bg-green-500 text-white" : "border border-border text-transparent"
                }`}
              >
                <Check className="h-3 w-3" />
              </span>
              {l.t}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function PayoutMockup() {
  return (
    <div aria-hidden className="rounded-2xl border border-border bg-white p-5 shadow-xl shadow-brand-900/10">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <BarChart3 className="h-4 w-4 text-brand-600" /> Recent sales
      </div>
      <ul className="mt-4 divide-y divide-border">
        {[
          ["Aarav S.", "UPI", "₹999"],
          ["Meera K.", "Card", "₹999"],
          ["Rohan P.", "Net banking", "₹1,499"],
        ].map(([n, m, a]) => (
          <li key={n} className="flex items-center justify-between py-3 text-sm">
            <div>
              <p className="font-medium">{n}</p>
              <p className="text-xs text-muted-foreground">{m}</p>
            </div>
            <span className="font-semibold text-green-600">+ {a}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">Paid straight to your Razorpay account</p>
    </div>
  );
}
