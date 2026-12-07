import Image from "next/image";
import Link from "next/link";
import {
  Award,
  BadgePercent,
  BarChart3,
  CalendarClock,
  CreditCard,
  Film,
  Layers,
  Mail,
  MessageCircle,
  MessagesSquare,
  Store,
  Trophy,
  Users,
} from "lucide-react";
import { TextLogo } from "@/components/logo";
import { LogoMark } from "@/components/logo-mark";
import { Reveal } from "@/components/marketing/reveal";
import { cn } from "@/lib/utils";
import { SplitHeading, TapeWord, Glow } from "./motion";
import {
  CouponVisual,
  DashboardVisual,
  DripVisual,
  OffersVisual,
  STOREFRONTS,
  StorefrontPhone,
  CertificateTile,
} from "./mockups";

// ---- Everything in one place ------------------------------------------------------------

const JOBS_A = [
  { icon: CreditCard, label: "Payments" },
  { icon: Film, label: "Video hosting" },
  { icon: Layers, label: "Course player" },
  { icon: Award, label: "Certificates" },
  { icon: MessagesSquare, label: "Community" },
  { icon: MessageCircle, label: "Q&A" },
];
const JOBS_B = [
  { icon: Mail, label: "Emails" },
  { icon: BadgePercent, label: "Coupons" },
  { icon: Users, label: "Affiliates" },
  { icon: Trophy, label: "Leaderboard" },
  { icon: Store, label: "Storefront" },
  { icon: BarChart3, label: "Reports" },
];

function JobRow({ jobs, direction }) {
  // The row is drawn twice so the loop has no seam.
  const items = [...jobs, ...jobs, ...jobs, ...jobs];
  return (
    <div className="home-marquee fade-x overflow-hidden py-2">
      <div className={cn("flex w-max", direction === "left" ? "home-marquee-left" : "home-marquee-right")} style={{ "--dur": "38s" }}>
        {items.map(({ icon: Icon, label }, i) => (
          <div key={i} className="pr-3">
            <div className="flex items-center gap-2.5 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-md">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Icon className="h-4 w-4" />
              </span>
              <span className="whitespace-nowrap text-sm font-semibold text-slate-800">{label}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AllInOne() {
  return (
    <section
      aria-labelledby="all-in-one-heading"
      className="relative z-10 overflow-hidden rounded-b-[32px] bg-[linear-gradient(180deg,#ffffff_0%,var(--sand)_22%)] md:rounded-b-[48px]"
    >
      <div className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 md:pb-28 md:pt-24">
        <Reveal className="text-center">
          <h2
            id="all-in-one-heading"
            className="text-[clamp(30px,calc(26.057px+1.5238vw),48px)] font-bold leading-[1.15] tracking-[-0.02em] text-[var(--ink)]"
          >
            Your whole school, now in <TapeWord>one place.</TapeWord>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-slate-600 sm:text-lg">
            No more stitching tools together. One login for you, and one for your students.
          </p>
        </Reveal>

        <div aria-hidden className="relative mt-14">
          <JobRow jobs={JOBS_A} direction="left" />
          <div className="relative z-10 my-6 flex justify-center">
            <Glow className="h-[420px] w-[420px]" />
            <div className="ai-border relative rounded-[28px] bg-white px-10 py-8 text-center shadow-2xl shadow-brand-900/10">
              <LogoMark className="mx-auto h-20 w-20" />
              <p className="mt-4 text-sm text-slate-500">Courses · Community · Payments</p>
              <div className="mt-4 flex items-center justify-center gap-2 text-xs font-medium text-emerald-700">
                <span className="relative flex h-2 w-2">
                  <span className="home-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                Everything connected
              </div>
            </div>
          </div>
          <JobRow jobs={JOBS_B} direction="right" />
        </div>
      </div>
    </section>
  );
}

// ---- Feature grid ------------------------------------------------------------------------

function BentoCard({ title, text, children, className, delay = 0, visualClass }) {
  return (
    <Reveal delay={delay} className={cn("h-full", className)}>
      <article className="group flex h-full flex-col overflow-hidden rounded-[28px] bg-[var(--sand)] p-6 ring-1 ring-black/5 transition duration-500 [transition-timing-function:var(--ease-out-expo)] hover:-translate-y-1 hover:shadow-xl hover:shadow-brand-900/10">
        <div className={cn("flex flex-1 items-center justify-center pb-6 transition duration-500 group-hover:scale-[1.02]", visualClass)}>
          {children}
        </div>
        <h3 className="text-lg font-semibold text-[var(--ink)]">{title}</h3>
        <p className="mt-1.5 text-sm text-slate-600">{text}</p>
      </article>
    </Reveal>
  );
}

export function Bento() {
  return (
    <section id="features" aria-labelledby="features-heading" className="relative scroll-mt-8 overflow-x-clip py-16 md:py-20 lg:py-[120px]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <SplitHeading
          id="features-heading"
          parts={["Built to grow", { text: "with you.", className: "text-gradient-brand" }]}
          className="justify-center text-center text-[clamp(30px,calc(26.057px+1.5238vw),48px)] font-bold leading-[1.05] tracking-[-0.02em] text-[var(--ink)]"
        />
        <Reveal>
          <p className="mx-auto mt-4 max-w-xl text-center text-base text-slate-600 sm:text-lg">
            Every tool it takes to go from your first sale to a full school is already in the box.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-4 md:grid-cols-6 md:gap-5">
          <BentoCard
            className="md:col-span-3 lg:col-span-2 lg:row-span-2"
            title="Release lessons on a schedule"
            text="Unlock each section a number of days after a student joins, or on a date you choose."
          >
            <DripVisual />
          </BentoCard>
          <BentoCard className="md:col-span-3 lg:col-span-2" delay={80} title="Sell offers and bundles" text="One course or several together, free or paid.">
            <OffersVisual />
          </BentoCard>
          <BentoCard className="md:col-span-3 lg:col-span-2" delay={160} title="Run coupons" text="Discount codes for launches and festivals, with limits and end dates.">
            <CouponVisual />
          </BentoCard>
          <BentoCard className="md:col-span-3 lg:col-span-2" delay={80} title="Hand out certificates" text="Students get a certificate with their name when they finish.">
            <CertificateTile name="Meera Iyer" course="Watercolour basics" className="w-56 rotate-[-3deg] shadow-lg transition duration-500 group-hover:rotate-0" />
          </BentoCard>
          <BentoCard className="md:col-span-3 lg:col-span-2" delay={160} title="Turn fans into affiliates" text="Give them a link and a share of every sale it brings in.">
            <div aria-hidden className="w-full max-w-64 space-y-2">
              {[
                ["Riya", "₹6,150", "w-full"],
                ["Aman", "₹3,900", "w-3/5"],
                ["Zoya", "₹2,250", "w-2/5"],
              ].map(([n, v, w]) => (
                <div key={n} className="rounded-xl bg-white p-2.5 shadow-sm">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-800">{n}</span>
                    <span className="font-semibold text-slate-900">{v}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
                    <div className={cn("h-full rounded-full bg-gradient-to-r from-amber-400 to-brand-600", w)} />
                  </div>
                </div>
              ))}
            </div>
          </BentoCard>
          <BentoCard className="md:col-span-3" delay={80} title="Emails that send themselves" text="Purchase receipts, checkout reminders, come-back nudges and course-completed notes.">
            <div aria-hidden className="w-full max-w-sm space-y-2">
              {[
                ["Payment received", "Thanks for joining Spoken English!"],
                ["Still thinking?", "Your seat in Guitar from zero is waiting"],
                ["We miss you", "Lesson 7 is ready when you are"],
              ].map(([s, b], i) => (
                <div
                  key={s}
                  className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm transition duration-500 group-hover:translate-x-1"
                  style={{ transitionDelay: `${i * 60}ms` }}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                    <Mail className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900">{s}</p>
                    <p className="truncate text-[11px] text-slate-500">{b}</p>
                  </div>
                </div>
              ))}
            </div>
          </BentoCard>
          <BentoCard className="md:col-span-6 lg:col-span-3" delay={160} title="Know your business" text="Sales, students and who is finishing lessons, on one dashboard.">
            <div className="w-full max-w-sm">
              <DashboardVisual />
            </div>
          </BentoCard>

          {/* The wide card: your storefront. */}
          <Reveal className="md:col-span-6">
            <article className="relative overflow-hidden rounded-[28px] bg-[var(--ink)] text-white">
              <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-[0.8fr_1.2fr]">
                <div className="relative z-10">
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-amber-300">
                    <CalendarClock className="h-3.5 w-3.5" aria-hidden /> Live the day you sign up
                  </span>
                  <h3 className="mt-4 text-[clamp(24px,calc(18.057px+1.5238vw),40px)] font-bold leading-[1.1] tracking-[-0.02em]">
                    Your own storefront, ready to share
                  </h3>
                  <p className="mt-3 max-w-md text-white/65">
                    One link for your page and one for each course. Pages load fast on phones and look good when
                    shared on WhatsApp and Instagram.
                  </p>
                  <Link
                    href="/signup"
                    className="mt-6 inline-flex h-11 items-center rounded-full bg-white px-6 text-sm font-semibold text-[var(--ink)] transition hover:bg-brand-50"
                  >
                    Make your storefront
                  </Link>
                </div>
                <div aria-hidden className="home-marquee fade-x -mx-6 overflow-hidden sm:-mx-10 lg:mx-0">
                  <div className="home-marquee-left flex w-max py-4" style={{ "--dur": "45s" }}>
                    {[...STOREFRONTS, ...STOREFRONTS].map((s, i) => (
                      <div key={i} className="pr-5">
                        <StorefrontPhone store={s} className="[zoom:0.8]" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

// ---- Final call to action and footer --------------------------------------------------------

const WALL_PHOTOS = ["aman", "vishal", "kunal-s", "dheeraj", "sagar", "kunal", "gautam"];
const WALL_BACKDROPS = [
  "radial-gradient(80% 55% at 50% 35%, #f08a35, transparent), linear-gradient(180deg, #3a2214, #6b3212)",
  "radial-gradient(80% 55% at 50% 35%, #b8662c, transparent), linear-gradient(180deg, #221916, #3d261d)",
];

// One drifting row of portraits. The list is doubled so the loop has no gap on wide screens.
function WallRow({ offset, direction, dur }) {
  const photos = Array.from({ length: 14 }, (_, k) => (offset + k) % WALL_PHOTOS.length);
  return (
    <div className={cn("flex w-max", direction === "left" ? "home-marquee-left" : "home-marquee-right")} style={{ "--dur": `${dur}s` }}>
      {[...photos, ...photos].map((p, i) => (
        <div key={i} className="shrink-0 pr-4">
          <div className="relative h-[210px] w-[184px] overflow-hidden rounded-2xl" style={{ background: WALL_BACKDROPS[i % 2] }}>
            <Image
              src={`/home/team/${WALL_PHOTOS[p]}.webp`}
              alt=""
              width={640}
              height={800}
              sizes="220px"
              className="absolute left-1/2 top-3 h-[125%] w-auto max-w-none -translate-x-1/2"
            />
          </div>
        </div>
      ))}
    </div>
  );
}

const FOOTER_LINKS = [
  {
    title: "Product",
    links: [
      { href: "#features", label: "Features" },
      { href: "#examples", label: "Examples" },
      { href: "#faq", label: "FAQ" },
      { href: "/demo", label: "Demo school" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/signup", label: "Sign up" },
      { href: "/login", label: "Log in" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/terms", label: "Terms of Service" },
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/refund", label: "Refund Policy" },
    ],
  },
];

export function FinalCta({ siteName, tagline }) {
  return (
    <div className="relative">
      <div aria-hidden className="final-backdrop absolute inset-0 bg-[var(--ink)]" />

      {/* A wall of portraits drifting sideways, fading out towards the headline. */}
      <div
        aria-hidden
        className="final-backdrop pointer-events-none absolute inset-x-0 top-0 h-[460px] overflow-hidden [mask-image:linear-gradient(180deg,#000_30%,transparent_95%)] md:h-[520px]"
      >
        <div className="absolute -left-24 top-10 flex origin-[800px_50%] -rotate-6 flex-col gap-4 opacity-70">
          <WallRow offset={0} direction="left" dur={70} />
          <WallRow offset={5} direction="right" dur={80} />
          <WallRow offset={9} direction="left" dur={75} />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-[var(--ink)]/40 via-transparent to-[var(--ink)]" />
      </div>

      <section
        aria-labelledby="final-heading"
        className="relative mx-auto flex max-w-7xl flex-col gap-8 px-4 pb-16 pt-[340px] text-white sm:px-10 md:pt-[400px] lg:flex-row lg:items-end lg:justify-between lg:px-20"
      >
        <div className="max-w-2xl">
          <SplitHeading
            id="final-heading"
            parts={["Launch or grow.", { text: "We made both simple.", className: "text-gradient-amber" }]}
            className="text-[clamp(30px,calc(26.057px+1.5238vw),52px)] font-bold leading-[1.05] tracking-[-0.02em] max-lg:justify-center max-lg:text-center"
          />
          <Reveal>
            <p className="mt-4 text-lg text-white/65 max-lg:text-center">
              Sign up free, add your first course, and share the link today. Or look around the demo school first: no
              sign-up needed.
            </p>
          </Reveal>
        </div>
        <Reveal delay={120} className="flex shrink-0 flex-col gap-3 whitespace-nowrap sm:flex-row max-lg:justify-center">
          <Link
            href="/signup"
            className="inline-flex h-12 items-center justify-center rounded-full bg-gradient-to-r from-amber-400 via-brand-500 to-brand-600 px-8 text-base font-semibold text-white shadow-lg shadow-brand-600/40 transition hover:brightness-110"
          >
            Get started free
          </Link>
          <Link
            href="/demo"
            className="inline-flex h-12 items-center justify-center rounded-full border border-white/25 px-8 text-base font-semibold text-white transition hover:bg-white/10"
          >
            Try the demo school
          </Link>
        </Reveal>
      </section>

      <footer className="relative mx-auto max-w-7xl px-4 pb-14 text-white sm:px-10 lg:px-20">
        <div className="grid gap-10 border-t border-white/10 pt-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <TextLogo tone="light" className="h-9" />
            <p className="mt-3 max-w-xs text-sm text-white/55">{tagline}</p>
          </div>
          {FOOTER_LINKS.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <p className="text-sm font-semibold text-white">{group.title}</p>
              <ul className="mt-3 space-y-2 text-sm">
                {group.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-white/55 transition hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="mt-10 text-xs text-white/40">
          © {siteName}. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
