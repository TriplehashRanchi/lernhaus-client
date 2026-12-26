import Image from "next/image";
import Link from "next/link";
import { IntroVideo } from "./intro-video";
import { Check, Minus, Plus, X } from "lucide-react";
import { TextLogo } from "@/components/logo";
import { Reveal } from "@/components/marketing/reveal";
import { SplitHeading } from "@/components/marketing/home/motion";
import { cn } from "@/lib/utils";
import { CtaButton } from "./cta";
import { CoachLoop } from "./coach-loop";
import { Countdown } from "./countdown";
import { COACHES, MESSAGE, RESULTS_ARE_SAMPLE } from "./proof";
import { AutomateArt, CheckoutArt, CommunityArt, CourseArt, GrowArt, WorkshopArt } from "./system-art";

const HEAD = "text-[clamp(30px,calc(24px+2.4vw),54px)] font-bold leading-[1.06] tracking-[-0.025em]";
const CREAM = "bg-[#f6f1ec]";
const DEV = process.env.NODE_ENV !== "production";

function Eyebrow({ children, dark }) {
  return <p className={cn("text-center text-xs font-semibold uppercase tracking-[0.2em] sm:text-sm", dark ? "text-amber-200/80" : "text-brand-600")}>{children}</p>;
}

function Glow({ className, corners }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="lp-grid absolute inset-0" />
      {corners && (
        <>
          <div className="lp-beam lp-beam-l" />
          <div className="lp-beam lp-beam-r" />
        </>
      )}
      {!corners && <div className={cn("animate-blob absolute left-1/2 -top-24 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-gradient-to-b from-brand-500/45 to-amber-500/20 blur-[120px]", className)} />}
    </div>
  );
}

// Shown only while developing, where real proof still has to be added.
function Slot({ children }) {
  if (!DEV) return null;
  return <p className="mx-auto mt-8 max-w-xl rounded-2xl border border-dashed border-slate-400 p-6 text-center text-sm text-slate-500">{children}</p>;
}

export function LandingHeader() {
  return (
    <header className="absolute inset-x-0 top-0 z-30">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-center px-4 md:h-20">
        <Link href="/" aria-label="Home" className="home-rise" style={{ "--delay": "0.1s" }}>
          <TextLogo tone="light" className="h-9" />
        </Link>
      </div>
    </header>
  );
}

// The id of a YouTube video from a watch, short or embed link, or null for any other link.
function youtubeId(url) {
  const match = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/.exec(url ?? "");
  return match ? match[1] : null;
}

// 1. The dark top: the promise, the video frame and the one button.
export function Hero({ video, poster, ends }) {
  const youtube = youtubeId(video);
  // "24 Dec" from the real end date, when there is one.
  const date = ends ? new Date(ends) : null;
  const endLabel = date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }) : null;
  return (
    <section className="relative overflow-hidden bg-[#0b0908] px-4 pb-16 pt-8 text-white sm:px-6 md:pb-24 md:pt-10">
      <Glow corners />
      <div className="relative mx-auto max-w-6xl text-center">
        <div className="home-rise mx-auto w-fit rounded-full shadow-[0_0_24px_rgb(255_140_40/0.35)]" style={{ "--delay": "0.15s" }}>
          <div className="lp-border rounded-full p-px">
            <p className="inline-flex items-center gap-3 rounded-full bg-[#14100d] px-3 py-1.5 text-sm font-semibold text-white sm:text-base">
              {endLabel && (
                <>
                  Ends {endLabel}
                  <span aria-hidden className="h-4 w-px bg-white/30" />
                </>
              )}
              <TextLogo tone="light" className="h-7" />
            </p>
          </div>
        </div>
        <div className="home-rise mt-6" style={{ "--delay": "0.2s" }}>
          <p className="bg-[linear-gradient(to_bottom,#fff_0_47%,#ffc04d_53%,#ff7a1a_100%)] bg-clip-text text-[clamp(26px,calc(18px+2vw),44px)] font-black uppercase leading-none tracking-tight text-transparent">
            Free demo
          </p>
        </div>
        <p className="home-rise mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-white/60" style={{ "--delay": "0.25s" }}>
          For coaches, creators and experts who teach online
        </p>
        <SplitHeading
          as="h1"
          auto
          delay={0.35}
          parts={["You filled this batch.", { text: "Next month, you start from zero again.", className: "text-gradient-amber" }]}
          className="mx-auto mt-4 max-w-[23em] justify-center text-[clamp(26px,calc(18px+2.2vw),46px)] font-extrabold leading-[1.2] tracking-[-0.03em]"
        />
        <p className="home-rise mx-auto mt-5 max-w-2xl text-base text-white/70 sm:text-lg" style={{ "--delay": "0.85s" }}>
          What if the students you already have <span className="font-semibold text-white">stayed, learned more and bought again</span>? See how to set that up on a <span className="font-semibold text-amber-300">free demo call</span>.
        </p>

        <div className="home-rise relative mx-auto mt-12 max-w-3xl xl:max-w-4xl" style={{ "--delay": "1s" }}>
          <div aria-hidden className="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br from-amber-400/40 via-brand-500/30 to-transparent blur-2xl" />
          <div className="lp-border relative rounded-[2rem] p-0.5">
          <div className="relative overflow-hidden rounded-[1.9rem] bg-[#14100d] p-2 sm:p-2.5">
            <div className="relative aspect-video overflow-hidden rounded-[1.4rem] bg-black">
              {youtube ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${youtube}?rel=0&modestbranding=1&playsinline=1`}
                  title="Watch: how AcademyPilot works"
                  allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="size-full"
                />
              ) : video ? (
                <IntroVideo src={video} poster={poster} />
              ) : (
                <Image src="/start/dash-home.webp" alt="The AcademyPilot dashboard" width={1600} height={900} priority sizes="(min-width: 768px) 768px, 100vw" className="size-full object-cover object-top" />
              )}
            </div>
          </div>
          </div>
        </div>

        <div className="home-rise mt-10 flex flex-col items-center gap-3" style={{ "--delay": "1.15s" }}>
          <CtaButton>Book my free demo</CtaButton>
        </div>
      </div>
    </section>
  );
}

function CoachCard({ c, i, copy }) {
  return (
    <figure
      aria-hidden={copy || undefined}
      className={cn(
        "group/face relative m-0 aspect-[4/5] w-[78vw] max-w-[22rem] shrink-0 overflow-hidden rounded-[22px] bg-[#1f1915] shadow-[0_16px_34px_rgb(122_82_30/0.14)] transition-[flex] duration-[550ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none sm:aspect-auto sm:w-44 sm:max-w-none lg:w-auto lg:min-w-0 lg:shrink lg:basis-0 lg:group-hover/faces:grow-[0.85] lg:hover:!grow-[1.8]",
        i === 2 ? "lg:grow-[1.7]" : "lg:grow",
        copy && "lg:hidden motion-reduce:hidden",
      )}
    >
      <Image src={c.photo} alt="" width={640} height={1000} sizes="(min-width: 640px) 30vw, 78vw" className="absolute inset-0 size-full object-cover object-top" />
      <div className="absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-[#14100d]/95 via-[#14100d]/60 to-transparent" />
      <figcaption className="absolute inset-x-2.5 bottom-6 text-center text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.45)] sm:bottom-4">
        <span className="block text-[22px] font-bold leading-[1.15] tracking-[-0.02em] sm:text-[17px]">{c.name}</span>
        <span className="block text-[19px] font-normal leading-[1.2] tracking-[-0.01em] text-white/85 sm:text-[15px]">{c.last}</span>
        <span className="mx-auto mt-3 block h-px w-8 bg-amber-400/80 sm:mt-2.5 sm:w-6" />
        <span className="mt-3 block text-balance text-[14px] font-medium leading-[1.35] tracking-[0.01em] text-white/75 sm:mt-2.5 sm:min-h-[2.7em] sm:text-[11px] sm:text-white/70">{c.role}</span>
      </figcaption>
    </figure>
  );
}

// 2. Cream proof: the kinds of coach it is built for, from proof.js.
export function Proof() {
  if (!COACHES.length && !DEV) return null;
  return (
    <section className={cn(CREAM, "relative overflow-hidden px-4 py-20 sm:px-6 md:py-28")}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,rgb(255_170_70/0.28),transparent_70%)]" />
      <div className="relative mx-auto max-w-6xl">
        <SplitHeading parts={["Built for coaches", "and creators", { text: "like you", className: "text-gradient-brand" }]} className={cn(HEAD, "mx-auto max-w-3xl justify-center text-center text-slate-900")} />
        {COACHES.length > 0 ? (
          // Phones and tablets: the cards drift past in an endless loop and can be swiped (CoachLoop; two copies).
          // Desktop: one row that fills the width, with the hover widen.
          <CoachLoop className="group/faces -mx-4 mt-12 sm:-mx-6 sm:h-96 lg:mx-0">
            <div className="flex w-max gap-3 pr-3 sm:h-full sm:gap-2 sm:pr-2 lg:w-full lg:pr-0">
              {COACHES.map((c, i) => (
                <CoachCard key={c.name + c.last} c={c} i={i} />
              ))}
              {COACHES.map((c, i) => (
                <CoachCard key={"copy-" + c.name + c.last} c={c} i={i} copy />
              ))}
            </div>
          </CoachLoop>
        ) : (
          <Slot>Coach cards go here: add real names, roles and photos in src/components/landing/proof.js.</Slot>
        )}
      </div>
    </section>
  );
}

// 3. The problem, in plain words.
const PROBLEMS = [
  { title: "Too many tools", text: "Your courses, payments and students live in different places, and none of them talk to each other." },
  { title: "Hours lost on admin", text: "You send access links and chase payments by hand, instead of teaching." },
  { title: "Students go quiet", text: "They buy, watch a lesson or two, and disappear. There is nothing to bring them back." },
];

export function Problem() {
  return (
    <section className="bg-white px-4 py-20 sm:px-6 md:py-28">
      <div className="mx-auto max-w-5xl">
        <Eyebrow>Sound familiar?</Eyebrow>
        <SplitHeading parts={["Running an academy shouldn’t", "feel like", { text: "running five tools.", className: "text-gradient-brand" }]} className={cn(HEAD, "mx-auto mt-4 max-w-5xl justify-center text-center text-[clamp(21px,calc(4px+4.4vw),54px)] leading-[1.12] text-slate-900")} />
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {PROBLEMS.map((p, i) => (
            <Reveal key={p.title} delay={i * 110}>
              <div
                className={cn(
                  "h-full rounded-[1.75rem] border p-7 sm:p-8",
                  i === PROBLEMS.length - 1
                    ? "border-transparent bg-[radial-gradient(120%_120%_at_0%_0%,#4a2a10_0%,#1f1712_45%,#14100d_100%)] shadow-[0_18px_40px_rgb(20_16_13/0.25)]"
                    : "border-[#eadfd2] bg-[#fbf6f0]",
                )}
              >
                <p className={cn("text-[11px] font-bold uppercase tracking-[0.2em]", i === PROBLEMS.length - 1 ? "text-amber-400" : "text-brand-600")}>Problem 0{i + 1}</p>
                <h3 className={cn("mt-5 text-[22px] font-bold leading-[1.2] tracking-[-0.02em]", i === PROBLEMS.length - 1 ? "text-white" : "text-slate-900")}>{p.title}</h3>
                <p className={cn("mt-4 text-[15px] leading-relaxed", i === PROBLEMS.length - 1 ? "text-white/70" : "text-slate-500")}>{p.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// 4. Six systems, each with a small drawn preview.
const SYSTEMS = [
  { Art: CheckoutArt, title: "Offers, checkout and your storefront", text: "One link for everything you sell, with payment by UPI, cards and net banking.", chips: ["Bundles", "Coupons", "Your own storefront", "Payouts to bank or UPI"] },
  { Art: CourseArt, title: "Courses and certificates", text: "Teach with video, audio, PDFs and text, released on your schedule.", chips: ["Drip schedule", "Assignments", "Q&A", "Certificates"] },
  { Art: WorkshopArt, title: "Live workshops on Zoom", text: "Schedule a session, and everyone who joins is told and reminded for you.", chips: ["Zoom", "Automatic reminders", "Free or paid"] },
  { Art: CommunityArt, title: "Community and rewards", text: "Students who talk to each other stay longer and finish more.", chips: ["Feed and channels", "Chat", "Points and badges"] },
  { Art: GrowArt, title: "Affiliates and leads", text: "Students and partners sell for you, and every enquiry gets a follow-up.", chips: ["Referral links", "Tracked payouts", "Lead follow-ups"] },
  { Art: AutomateArt, title: "Mobile app and automatic messages", text: "Students learn on their phone, and the right message goes out without you.", chips: ["Student mobile app", "Purchase and progress emails", "WhatsApp (coming soon)"] },
];

export function Systems() {
  return (
    <section className="relative overflow-hidden bg-[#0b0908] px-4 py-20 text-white sm:px-6 md:py-28">
      <Glow className="opacity-60" />
      <div className="relative mx-auto max-w-6xl">
        <Eyebrow dark>Everything in one place</Eyebrow>
        <SplitHeading parts={["Six systems. One platform.", { text: "Zero juggling.", className: "text-gradient-amber" }]} className={cn(HEAD, "mx-auto mt-4 max-w-3xl justify-center text-center")} />
        <div className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2 lg:grid-cols-3">
          {SYSTEMS.map((s, i) => (
            <Reveal key={s.title} delay={(i % 3) * 100}>
              <div className="lp-border h-full rounded-[1.75rem] p-px">
              <div className="flex h-full flex-col rounded-[calc(1.75rem-1px)] bg-[#120e0c] p-2.5">
                <div aria-hidden className="relative flex h-56 items-center justify-center overflow-hidden rounded-[1.4rem] border border-white/10 bg-[radial-gradient(ellipse_70%_60%_at_50%_0%,rgb(237_76_16/0.28),transparent_70%)] bg-[#120d0a]">
                  <div className="scale-[0.86]">
                    <s.Art />
                  </div>
                </div>
                <div className="flex flex-1 flex-col px-3.5 pb-4 pt-5">
                  <h3 className="text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">{s.title}</h3>
                  <p className="mt-2 text-base leading-relaxed text-white/65">{s.text}</p>
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {s.chips.map((chip) => (
                      <li key={chip} className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-0.5 text-[13px] font-medium text-white/85">{chip}</li>
                    ))}
                  </ul>
                </div>
              </div>
              </div>
            </Reveal>
          ))}
        </div>
        <div className="mt-14 flex justify-center">
          <CtaButton>Book my free demo</CtaButton>
        </div>
      </div>
    </section>
  );
}

// 4b. The product itself: the dashboard on a laptop, what students see on two phones. Pictures of the demo school.
function Phone({ src, alt, className }) {
  return (
    <div className={cn("absolute rounded-[1.4rem] bg-[#14100d] p-1 shadow-[0_24px_50px_rgb(60_35_10/0.35)] sm:rounded-[2rem] sm:p-1.5", className)}>
      <Image src={src} alt={alt} width={560} height={1215} sizes="(min-width: 1024px) 200px, 28vw" className="h-auto w-full rounded-[1.15rem] sm:rounded-[1.6rem]" />
    </div>
  );
}

export function Glimpse() {
  return (
    <section className={cn(CREAM, "relative overflow-hidden px-4 pb-10 pt-20 sm:px-6 md:pb-12 md:pt-28")}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,rgb(255_170_70/0.28),transparent_70%)]" />
      <div className="relative mx-auto max-w-6xl">
        <SplitHeading parts={["Your academy,", { text: "on every screen.", className: "text-gradient-brand" }]} className={cn(HEAD, "mx-auto justify-center text-center text-slate-900")} />
        <p className="mx-auto mt-5 max-w-xl text-center text-base text-slate-500 sm:text-lg">Run courses, students and payments from one dashboard, while your students learn in an app with your own name and logo.</p>
        <Reveal>
          <div className="relative mx-auto mt-14 max-w-5xl pb-8 sm:pb-12 xl:max-w-6xl">
            <div className="w-[88%] rounded-t-[1rem] bg-[#1b1613] p-1.5 pb-0 shadow-[0_30px_70px_rgb(60_35_10/0.28)] sm:rounded-t-[1.4rem] sm:p-3 sm:pb-0">
              <Image src="/start/shot-academy-courses.webp" alt="The AcademyPilot dashboard: your courses, students and lessons" width={1600} height={895} sizes="(min-width: 1280px) 1050px, (min-width: 1024px) 900px, 88vw" className="h-auto w-full rounded-t-md sm:rounded-t-lg" />
            </div>
            <div className="-mt-px h-2 w-[94%] -translate-x-[3.2%] rounded-b-2xl bg-gradient-to-b from-[#d8d1c9] to-[#b5ada3] sm:h-3.5" />
            <Phone src="/start/shot-phone-course.webp" alt="A course in the student app" className="bottom-0 right-[1%] w-[26%] sm:right-0 sm:w-[18%]" />
            <Phone src="/start/shot-phone-login.webp" alt="The student app login, under your own name and logo" className="bottom-6 right-[15%] hidden w-[16%] sm:block" />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

// 5. Cream results: a real message from a coach. Only from proof.js.
export function Results() {
  const show = DEV || !RESULTS_ARE_SAMPLE;
  if (!show || !MESSAGE) return null;
  return (
    <section className={cn(CREAM, "px-4 py-20 sm:px-6 md:py-28")}>
      <div className="mx-auto max-w-5xl">
        <Eyebrow>Already happening</Eyebrow>
        <SplitHeading parts={["Coaches who made", { text: "the switch", className: "text-gradient-brand" }]} className={cn(HEAD, "mx-auto mt-4 justify-center text-center text-slate-900")} />
        {MESSAGE && (
          <Reveal>
            <div className="mt-8 rounded-[1.5rem] bg-white p-3 shadow-[0_20px_50px_rgb(122_82_30/0.08)] sm:mt-12 sm:rounded-[1.75rem] sm:p-8">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-600">A message from one of our coaches</p>
              {MESSAGE.src ? (
                <Image src={MESSAGE.src} alt={MESSAGE.alt} width={1200} height={640} className="mt-5 h-auto w-full rounded-2xl" />
              ) : (
                <div className="mt-3 flex items-start gap-2 rounded-2xl bg-[#efe9dc] bg-[radial-gradient(rgb(120_100_70/0.09)_1.5px,transparent_1.5px)] p-2 sm:mt-5 sm:gap-2.5 [background-size:18px_18px] sm:gap-3 sm:p-3.5">
                  <Image src={MESSAGE.photo} alt="" width={72} height={72} className="size-7 shrink-0 rounded-full object-cover object-top sm:size-9" />
                  <div className="relative min-w-0 flex-1 pb-4">
                    <div className="rounded-lg rounded-tl-none bg-white px-2.5 pb-1.5 pt-2 shadow-[0_1px_1px_rgb(0_0_0/0.12)] sm:px-3.5 sm:pb-2 sm:pt-2.5">
                      <div className="flex select-none items-center justify-between" aria-hidden>
                        <span className="text-[13px] font-semibold text-sky-600 blur-[4px]">{MESSAGE.name}</span>
                        <span className="text-xs text-slate-400 blur-[3px]">12/10/2026</span>
                      </div>
                      <div className="mt-1 space-y-2 text-[12.5px] leading-[1.4] text-slate-900 sm:mt-1.5 sm:space-y-4 sm:text-[15px] sm:leading-[1.5]">
                        {MESSAGE.text.map((t) => (
                          <p key={t}>{t}</p>
                        ))}
                      </div>
                      <p className="-mt-1 text-right text-xs text-slate-400">{MESSAGE.time}</p>
                    </div>
                    <span className="absolute bottom-0 left-2 flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[13px] text-slate-500 shadow-[0_1px_2px_rgb(0_0_0/0.18)]">❤️ 👍 {MESSAGE.likes}</span>
                  </div>
                </div>
              )}
              {MESSAGE.caption && (
                <p className="mt-5 text-base text-slate-500 sm:text-lg">
                  {MESSAGE.caption[0]}
                  <span className="font-bold text-brand-600">{MESSAGE.caption[1]}</span>
                  {MESSAGE.caption[2]}
                </p>
              )}
            </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}

// 6. Where the visitor is today.
const STAGES = [
  { label: "Just launching", quote: "“I have the knowledge. I don’t have the system.”", text: "Set up your academy, add your first course and share one link, instead of rebuilding everything later." },
  { label: "Growing", quote: "“I’m selling, but everything still needs me.”", text: "Move payments, access and reminders onto one platform, so the daily admin stops landing on you." },
  { label: "Ready to scale", quote: "“I have the audience. Now I need more to offer them.”", text: "Add workshops, a community, certificates and a mobile app, and grow without adding more work." },
];

export function Stages() {
  return (
    <section className="bg-white px-4 py-20 sm:px-6 md:py-28">
      <div className="mx-auto max-w-5xl">
        <Eyebrow>Wherever you are</Eyebrow>
        <SplitHeading parts={["Built for every", { text: "stage of your journey", className: "text-gradient-brand" }]} className={cn(HEAD, "mx-auto mt-4 justify-center text-center text-slate-900")} />
        <p className="mx-auto mt-5 max-w-xl text-center text-base text-slate-500 sm:text-lg">
          You don’t need a big audience to start. <span className="font-bold text-slate-900">Which one sounds like you?</span>
        </p>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {STAGES.map((s, i) => {
            const dark = i === STAGES.length - 1;
            return (
              <Reveal key={s.label} delay={i * 110}>
                <div
                  className={cn(
                    "h-full rounded-[1.75rem] border p-7 transition duration-300 hover:-translate-y-1 sm:p-8",
                    dark
                      ? "border-transparent bg-[radial-gradient(120%_120%_at_0%_0%,#4a2a10_0%,#1f1712_45%,#14100d_100%)] shadow-[0_18px_40px_rgb(20_16_13/0.25)]"
                      : "border-[#eadfd2] bg-[#fbf6f0]",
                  )}
                >
                  <p className={cn("text-[11px] font-bold uppercase tracking-[0.2em]", dark ? "text-amber-400" : "text-brand-600")}>{s.label}</p>
                  <h3 className={cn("mt-5 text-[22px] font-bold leading-[1.2] tracking-[-0.02em]", dark ? "text-white" : "text-slate-900")}>{s.quote}</h3>
                  <p className={cn("mt-4 text-[15px] leading-relaxed", dark ? "text-white/70" : "text-slate-500")}>{s.text}</p>
                </div>
              </Reveal>
            );
          })}
        </div>
        <Reveal>
          <div className="mt-4 flex flex-col items-center gap-5 rounded-[1.75rem] border border-[#eadfd2] bg-[#fbf6f0] p-6 text-center md:flex-row md:gap-7 md:px-8 md:text-left">
            <div className="shrink-0 md:border-r md:border-[#e3d5c4] md:pr-7">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-900">Free demo call</p>
              <p className="mt-1 text-2xl font-extrabold tracking-[-0.02em] text-slate-900">30 minutes</p>
            </div>
            <p className="flex-1 text-[15px] leading-relaxed text-slate-600">Whichever stage you are at, we look at how you teach today and show you how it would run on AcademyPilot.</p>
            <CtaButton>Book my free demo</CtaButton>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

// 7. Is this for you?
const FOR = [
  "You teach or coach, and want your own academy online",
  "You want payments, students and lessons in one place",
  "You are tired of sending links and checking payment screenshots by hand",
  "You want to be paid directly, not through a middleman",
  "You want your students to stay, finish and come back for more",
  "You want your own brand and your own app, not a page on someone else’s site",
];
const NOT_FOR = [
  "You are looking for a free tool with no support",
  "You don’t plan to teach or sell anything online",
  "You want a ready-made course to resell",
  "You are happy running everything by hand on WhatsApp",
  "You expect students to arrive without sharing your own link",
  "You want overnight results without putting in the teaching",
];

export function Fit() {
  return (
    <section className={cn(CREAM, "px-4 py-20 sm:px-6 md:py-28")}>
      <div className="mx-auto max-w-5xl">
        <Eyebrow>Be honest</Eyebrow>
        <SplitHeading parts={["Is AcademyPilot", { text: "for you?", className: "text-gradient-brand" }]} className={cn(HEAD, "mx-auto mt-4 justify-center text-center text-slate-900")} />
        <div className="mx-auto mt-12 grid max-w-4xl gap-4 md:grid-cols-2">
          <Reveal>
            <div className="h-full rounded-[1.5rem] border border-emerald-200 bg-gradient-to-b from-white to-emerald-50/70 p-6 shadow-[0_16px_40px_rgb(16_120_80/0.10)] sm:p-7">
              <div className="flex items-center gap-3 border-b border-emerald-900/10 pb-5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white"><Check className="size-4" strokeWidth={3} /></span>
                <h3 className="text-lg font-bold tracking-[-0.02em] text-slate-900">This is for you if</h3>
              </div>
              <ul className="mt-5 space-y-3.5">
                {FOR.map((t) => (
                  <li key={t} className="flex items-start gap-3 text-[15px] leading-relaxed text-slate-700">
                    <span className="mt-1 flex size-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300"><Check className="size-2.5" strokeWidth={3.5} /></span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
          <Reveal delay={110}>
            <div className="h-full rounded-[1.5rem] border border-[#eadfd2] bg-white p-6 sm:p-7">
              <div className="flex items-center gap-3 border-b border-slate-900/10 pb-5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#ebe3da] text-slate-500"><X className="size-4" strokeWidth={2.5} /></span>
                <h3 className="text-lg font-bold tracking-[-0.02em] text-slate-900">This isn’t for you if</h3>
              </div>
              <ul className="mt-5 space-y-3.5">
                {NOT_FOR.map((t) => (
                  <li key={t} className="flex items-start gap-3 text-[15px] leading-relaxed text-slate-500">
                    <span className="mt-1 flex size-4 shrink-0 items-center justify-center rounded-full bg-[#f3ece4] text-[#a8795a] ring-1 ring-[#e3d5c4]"><X className="size-2.5" strokeWidth={3.5} /></span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
        <div className="mt-12 flex justify-center">
          <CtaButton>See if it fits you</CtaButton>
        </div>
      </div>
    </section>
  );
}

// 8. The dark close. The countdown only shows when a real end date is set.
export function Closing({ ends }) {
  return (
    <section className="relative overflow-hidden bg-[#0b0908] px-4 pb-24 pt-28 text-center text-white sm:px-6 md:pb-32 md:pt-36">
      <Glow corners />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(70%_100%_at_50%_0%,rgb(150_80_20/0.35),transparent_70%)]" />
      <div className="relative mx-auto max-w-4xl">
        <SplitHeading
          parts={["If this made sense,", "and you’re ready,", { text: "let’s plan your academy.", className: "text-gradient-amber font-light" }]}
          className="mx-auto max-w-[13em] justify-center text-[clamp(34px,calc(18px+4.2vw),78px)] font-extrabold leading-[1.05] tracking-[-0.035em]"
        />
        <p className="mx-auto mt-7 max-w-md text-base leading-relaxed text-white/75 sm:text-lg">
          Tell us what you teach and where you are today. On a free call we show you the platform live and plan how your academy would run on it.
        </p>
        {ends && <Countdown ends={ends} boxed className="mt-10" />}
        <div className="mt-10 flex justify-center">
          <CtaButton>Book my free demo</CtaButton>
        </div>
        <p className="mt-5 text-sm text-white/55">Three short questions · Free call · No payment needed</p>
      </div>
    </section>
  );
}

// 9. Questions.
const QUESTIONS = [
  { q: "Do I need technical skills?", a: "No. You can go from sign-up to a live course without writing code or hiring a developer." },
  { q: "How quickly can I be live?", a: "If your lessons are ready, the same day. Add a course, upload your lessons, set a price and share your link." },
  { q: "How do I get paid?", a: "Students pay by UPI, cards or net banking. Your earnings build up in your account and you withdraw them to your bank account or UPI." },
  { q: "What happens on the demo call?", a: "We show you the platform live, answer your questions and help you plan your first course." },
  { q: "Does the demo call cost anything?", a: "No. The call is free and you don’t need to pay or add a card to book it." },
  { q: "Can I look around before the call?", a: "Yes. The demo school is open to everyone, with sample courses, students and sales." },
];

export function Faq() {
  return (
    <section className="bg-white px-4 py-20 sm:px-6 md:py-28">
      <div className="mx-auto max-w-5xl">
        <SplitHeading parts={["Got", { text: "questions?", className: "text-gradient-brand" }]} className={cn(HEAD, "justify-center text-center text-slate-900")} />
        <div className="mt-12 space-y-4">
          {QUESTIONS.map((item, i) => (
            // Sharing one name makes the browser close the others when one opens.
            <details
              key={item.q}
              name="lp-faq"
              open={i === 0}
              className="group rounded-[1.75rem] border-2 border-slate-200/80 bg-white px-6 py-6 transition-colors open:border-amber-400 sm:px-8 sm:py-7"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-semibold text-slate-900 sm:text-xl [&::-webkit-details-marker]:hidden">
                {item.q}
                <Plus className="size-6 shrink-0 text-slate-500 group-open:hidden" strokeWidth={1.5} />
                <Minus className="hidden size-6 shrink-0 text-slate-500 group-open:block" strokeWidth={1.5} />
              </summary>
              <p className="mt-4 max-w-4xl text-base leading-relaxed text-slate-600 sm:text-lg">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
