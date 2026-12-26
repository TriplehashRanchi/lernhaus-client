import Image from "next/image";
import Link from "next/link";
import { TextLogo } from "@/components/logo";
import { LogoMark } from "@/components/logo-mark";
import { cn } from "@/lib/utils";
import { SplitHeading, CountRoll } from "./motion";

const NAV = [
  { href: "#features", label: "Features" },
  { href: "#examples", label: "Examples" },
  { href: "#faq", label: "FAQ" },
  { href: "/demo", label: "Demo" },
];

// The header sits over the dark hero and scrolls away with it.
export function HomeHeader() {
  return (
    <header className="absolute inset-x-0 top-0 z-30">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 md:h-20 lg:px-10">
        <Link href="/" aria-label="Home" className="home-rise" style={{ "--delay": "0.1s" }}>
          <TextLogo tone="light" className="h-8 sm:h-9" />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-8 text-sm md:flex">
          {NAV.map((l, i) => (
            <a
              key={l.href}
              href={l.href}
              className="home-rise text-white/70 transition hover:text-white"
              style={{ "--delay": `${0.15 + i * 0.05}s` }}
            >
              {l.label}
            </a>
          ))}
        </nav>
        <div className="home-rise flex items-center gap-1.5 sm:gap-3" style={{ "--delay": "0.35s" }}>
          <Link href="/login" className="whitespace-nowrap rounded-full px-2.5 py-2 text-sm font-medium text-white/85 transition hover:text-white sm:px-3">
            Log in
          </Link>
          <Link
            href="/signup"
            className="whitespace-nowrap rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-brand-50 sm:px-5"
          >
            Sign up
          </Link>
        </div>
      </div>
    </header>
  );
}

// The coaches, one per column. These are ordinary photos with their own backgrounds (public/start), so each one
// fills its column and fades out at the top and bottom, instead of standing as a cut-out.
// The last three are stock photos of coaches. Phones show the first four, tablets six, wider screens all eight.
export const PORTRAITS = [
  ...["prammit", "hans2", "harmeet11", "deepak", "dhvani"].map((name) => `/start/coach-${name}.webp`),
  "/start/face-yoga.webp",
  "/start/face-business.webp",
  "/start/face-creator.webp",
];

// How far each photo is moved up (negative) or down, as a percentage of the row's height, so that every head
// starts on the same line. One value per photo, in the order above.
const HEAD_SHIFT = [7, -2.7, -1.1, 4, 0.3, -9.2, -7.1, 2.1];

// A row of tall portraits that rise into place one after another, then stay still. Each photo is sized
// by the column's height, so the faces sit in the middle of the photo band at any screen size. Each fades
// into its backdrop at the bottom, and the whole row fades out towards the headline. Phones show four
// columns, tablets six, wider screens all eight.
function HeroColumns() {
  return (
    <div
      aria-hidden
      className="fade-y-hero absolute inset-x-0 top-0 flex h-[66%] overflow-hidden sm:h-[78%]"
    >
      {PORTRAITS.map((src, c) => (
        <div
          key={src}
          className={cn(
            "home-column-up relative h-full flex-1 overflow-hidden",
            c >= 4 && "max-md:hidden",
            c >= 6 && "max-lg:hidden"
          )}
          style={{
            "--delay": `${c * 0.06}s`,
          }}
        >
          <Image
            src={src}
            alt=""
            width={640}
            height={800}
            priority={c < 4}
            quality={90}
            sizes="640px"
            className="absolute inset-x-0 h-[104%] w-full object-cover object-top [mask-image:linear-gradient(180deg,transparent,#000_8%)]"
            style={{ top: `${HEAD_SHIFT[c]}%` }}
          />
        </div>
      ))}
      {/* Darkens the top for the header, and the whole row a little so the headline stays the focus. */}
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/60 to-black/0" />
      <div className="absolute inset-0 bg-black/10" />
    </div>
  );
}

const HERO_FACTS = [
  { value: "9+", label: "Tools in one place" },
  { value: "₹0", label: "To get started" },
  { value: "1 link", label: "To share everything" },
];

export function Hero() {
  return (
    <section aria-labelledby="hero-heading" className="relative z-10 flex min-h-[max(640px,min(100svh,1000px))] flex-col">
      <div aria-hidden className="hero-shape pointer-events-none absolute inset-0 overflow-hidden rounded-b-[32px] bg-[var(--ink)] md:rounded-b-[40px]">
        <HeroColumns />
        <div className="hero-edge-glow" />
        <div className="hero-edge-halo" />
        <div className="hero-edge-noise" />
      </div>

      <div className="relative mx-auto mt-auto flex max-w-5xl flex-col items-center px-4 pb-20 pt-28 text-center text-white sm:px-6 md:pb-28">
        <SplitHeading
          as="h1"
          id="hero-heading"
          auto
          delay={0.3}
          parts={["Turn what you know into", { text: "an online school", className: "text-gradient-amber" }]}
          className="max-w-[22ch] justify-center text-[clamp(36px,calc(28.571px+1.9048vw),60px)] font-bold leading-[1.05] tracking-[-0.02em] max-sm:[text-shadow:0_2px_16px_rgb(0_0_0/0.55)]"
        />
        <p
          className="home-rise mt-6 max-w-2xl text-base text-white/70 sm:text-lg"
          style={{ "--delay": "0.75s" }}
        >
          Courses, community, certificates, Q&A and payments by UPI, cards or net banking. One platform,
          built for teachers and creators in India.
        </p>
        <div className="home-rise mt-9 flex w-full flex-col gap-3 sm:w-auto sm:flex-row" style={{ "--delay": "0.9s" }}>
          <Link
            href="/signup"
            className="inline-flex h-12 items-center justify-center rounded-full bg-gradient-to-r from-amber-400 via-brand-500 to-brand-600 px-8 text-base font-semibold text-white shadow-lg shadow-brand-600/40 transition hover:brightness-110"
          >
            Get started free
          </Link>
          <Link
            href="/demo"
            className="inline-flex h-12 items-center justify-center rounded-full border border-white/25 bg-white/5 px-8 text-base font-semibold text-white backdrop-blur transition hover:bg-white/15"
          >
            Try the demo school
          </Link>
        </div>
        <dl className="home-rise mt-10 flex w-full items-start justify-center gap-x-4 sm:w-auto sm:gap-x-20" style={{ "--delay": "1.05s" }}>
          {HERO_FACTS.map((fact) => (
            <div key={fact.label} className="flex min-w-0 flex-1 flex-col items-center text-center sm:flex-none">
              <dt className="order-2 mt-1.5 text-balance text-[10px] font-semibold uppercase leading-tight tracking-wide text-white/55 sm:text-xs">{fact.label}</dt>
              <dd className="text-2xl font-bold leading-none sm:text-[32px]">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Sits in the notch cut out of the hero's lower edge. */}
      <a
        href="#stats"
        aria-label="Scroll down"
        className="home-rise absolute -bottom-8 left-1/2 block h-16 w-16 -translate-x-1/2 overflow-hidden rounded-full shadow-lg shadow-brand-600/30"
        style={{ "--delay": "1.2s" }}
      >
        <LogoMark className="h-16 w-16" />
      </a>
    </section>
  );
}

// Three facts about the platform, with digits that roll up into place.
export function Stats({ commission }) {
  const stats = [
    { value: "6", label: "kinds of lessons", note: "Video, YouTube, PDF, audio, image and text" },
    { value: `${100 - commission}%`, label: "of every sale is yours", note: `We keep ${commission}% of each paid sale` },
    { value: "3", label: "ways for students to pay", note: "UPI, cards and net banking" },
  ];
  return (
    <section id="stats" aria-labelledby="stats-heading" className="relative scroll-mt-8 bg-white">
      <div className="mx-auto max-w-6xl px-4 pb-20 pt-20 sm:px-6 md:pb-28 md:pt-28">
        <SplitHeading
          id="stats-heading"
          parts={["Everything a teacher needs.", { text: "Nothing they don’t.", className: "text-gradient-brand" }]}
          className="justify-center text-center text-[clamp(30px,calc(26.057px+1.5238vw),48px)] font-bold leading-[1.05] tracking-[-0.02em] text-[var(--ink)]"
        />
        <dl className="mt-14 grid gap-10 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-slate-200">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col items-center px-6 text-center">
              <dt className="sr-only">{s.label}</dt>
              <dd className="order-first text-[clamp(48px,6vw,80px)] font-bold leading-none tracking-[-0.04em] text-[var(--ink)]">
                <CountRoll value={s.value} />
              </dd>
              <dd aria-hidden className="mt-3 text-base font-semibold text-slate-900">
                {s.label}
              </dd>
              <dd className="mt-1 text-sm text-muted-foreground">{s.note}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
