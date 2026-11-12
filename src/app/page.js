import Link from "next/link";
import {
  BookOpen,
  Check,
  IndianRupee,
  Link2,
  PlayCircle,
  ShieldCheck,
  Smartphone,
  Users,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { MarketingHeader } from "@/components/marketing/header";
import { MarketingFooter } from "@/components/marketing/footer";
import { Reveal } from "@/components/marketing/reveal";
import {
  DashboardMockup,
  FloatingCard,
  PayoutMockup,
  PhoneMockup,
  PlayerMockup,
} from "@/components/marketing/mockups";
import { site } from "@/lib/site";

const showcase = [
  {
    eyebrow: "Get paid directly",
    title: "Students pay you. Not us.",
    text: "Connect your own Razorpay account. Every payment by UPI, card or net banking goes straight to you, and the platform never holds your money.",
    points: ["No commission on your sales", "Instant access after payment", "Free courses supported"],
    visual: <PayoutMockup />,
  },
  {
    eyebrow: "Teach your way",
    title: "A course builder that stays out of your way",
    text: "Organise modules and lessons, add free previews, and schedule lessons to unlock over time. Reorder with a drag.",
    points: ["Video, text and free previews", "Drip content by days, date or progress", "Publish and unpublish anytime"],
    visual: <PlayerMockup />,
  },
  {
    eyebrow: "Know your students",
    title: "See sales and learning progress in one place",
    text: "Your dashboard shows revenue, students and who is completing lessons, so you always know what is working.",
    points: ["Sales and student lists", "Per-student progress", "Order history"],
    visual: <DashboardMockup />,
  },
];

const features = [
  { icon: PlayCircle, title: "Protected video", text: "Short-lived signed playback links make casual downloading and link sharing much harder." },
  { icon: Link2, title: "Your own storefront", text: "Share one link to your page and each course. Pages load fast and look good when shared." },
  { icon: Smartphone, title: "Built for mobile", text: "Most learners are on their phones, so every screen is designed for small screens first." },
  { icon: Users, title: "Student accounts", text: "Students log in to see their courses and pick up where they left off." },
  { icon: IndianRupee, title: "Made for India", text: "Prices in rupees and the payment methods Indian students already use." },
  { icon: ShieldCheck, title: "Secure by design", text: "Access is checked on the server for every lesson, and your payment keys are encrypted." },
];

const steps = [
  { n: "1", title: "Build your course", text: "Add modules, lessons and videos. Set a price, or make it free." },
  { n: "2", title: "Share your link", text: "Publish and send your course link to your audience." },
  { n: "3", title: "Get paid, students learn", text: "Students pay and get instant access. You see the sale right away." },
];

const planPoints = [
  "Unlimited courses and students",
  "Payments go directly to your Razorpay account",
  "Protected video hosting",
  "Student progress tracking",
  "Your own storefront page",
];

const faqs = [
  { q: "How do I get paid?", a: "You connect your own Razorpay account. Students pay through Razorpay and the money goes directly to you. The platform never holds your funds." },
  { q: "Does the platform take a commission on my sales?", a: "No. Pricing is a simple monthly subscription, not a cut of your sales." },
  { q: "Which payment methods can students use?", a: "Whatever your Razorpay account supports, including UPI, cards and net banking." },
  { q: "Can I sell a free course?", a: "Yes. Free courses skip payment and students get access straight away." },
  { q: "How are my videos protected?", a: "Videos are served through short-lived signed links, and only enrolled students can play them. No protection stops screen recording completely, but this makes casual downloading and link sharing much harder." },
  { q: "Do I need technical skills?", a: "No. You can go from sign-up to a live course without writing code or needing a developer." },
];

function CtaButtons({ className = "" }) {
  return (
    <div className={`flex flex-col gap-3 sm:flex-row ${className}`}>
      <Link href="/signup" className={`${buttonVariants()} h-12 px-7 text-base shadow-lg shadow-brand-600/30`}>
        Start selling your course
      </Link>
      <Link href="/login" className={`${buttonVariants({ variant: "outline" })} h-12 px-7 text-base`}>
        Log in
      </Link>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <MarketingHeader />
      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-brand-50 via-white to-white" />
          <div aria-hidden className="pointer-events-none absolute -left-32 top-10 -z-10 h-96 w-96 rounded-full bg-brand-500/20 blur-3xl motion-safe:animate-blob" />
          <div aria-hidden className="pointer-events-none absolute -right-24 top-40 -z-10 h-96 w-96 rounded-full bg-highlight/20 blur-3xl motion-safe:animate-blob" />

          <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <Badge variant="secondary" className="mb-6">Made for creators in India</Badge>
              <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight sm:text-6xl">
                Turn what you know into a{" "}
                <span className="bg-gradient-to-r from-brand-600 via-brand-500 to-highlight bg-clip-text text-transparent">
                  course people pay for
                </span>
              </h1>
              <p className="mt-6 max-w-xl text-lg text-muted-foreground">
                Build your course, share one link, and get paid directly by UPI, cards or net banking.
                Your students learn from a clean video player with progress tracking.
              </p>
              <CtaButtons className="mt-9" />
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
                {["No commission on sales", "Live in under 30 minutes", "Works great on mobile"].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-brand-600" aria-hidden /> {t}
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative mx-auto w-full max-w-md py-6">
              <div aria-hidden className="absolute inset-x-6 inset-y-0 -z-10 rounded-[3rem] bg-gradient-to-br from-brand-500 to-brand-900 opacity-90 blur-2xl" />
              <PhoneMockup className="motion-safe:animate-float-slow" />
              <FloatingCard
                icon={IndianRupee}
                tone="green"
                title="₹999 received"
                text="Paid via UPI"
                className="absolute -left-2 top-16 motion-safe:animate-float sm:-left-10"
              />
              <FloatingCard
                icon={Users}
                title="New student joined"
                text="Access granted"
                className="absolute -right-2 bottom-20 motion-safe:animate-float sm:-right-10"
              />
            </div>
          </div>
        </section>

        {/* Payment methods strip (no customer logos: none exist yet) */}
        <section className="border-y border-border bg-surface">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 py-6 text-sm text-muted-foreground sm:px-6">
            <span className="font-medium text-foreground">Students can pay with</span>
            {["UPI", "Debit and credit cards", "Net banking", "Powered by Razorpay"].map((m) => (
              <span key={m} className="rounded-full border border-border bg-background px-4 py-1.5">{m}</span>
            ))}
          </div>
        </section>

        {/* Showcase rows */}
        <section id="features" className="scroll-mt-16">
          <div className="mx-auto max-w-6xl space-y-24 px-4 py-20 sm:px-6 md:py-28">
            {showcase.map((s, i) => (
              <div key={s.title} className="grid items-center gap-12 lg:grid-cols-2">
                <Reveal className={i % 2 ? "lg:order-2" : ""}>
                  <p className="text-sm font-semibold uppercase tracking-wide text-brand-600">{s.eyebrow}</p>
                  <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{s.title}</h2>
                  <p className="mt-4 text-lg text-muted-foreground">{s.text}</p>
                  <ul className="mt-6 space-y-3">
                    {s.points.map((p) => (
                      <li key={p} className="flex items-center gap-3">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                          <Check className="h-3.5 w-3.5" aria-hidden />
                        </span>
                        {p}
                      </li>
                    ))}
                  </ul>
                </Reveal>
                <Reveal delay={150}>
                  <div className="relative mx-auto max-w-md">
                    <div aria-hidden className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-br from-brand-100 to-brand-50" />
                    {s.visual}
                  </div>
                </Reveal>
              </div>
            ))}
          </div>
        </section>

        {/* Feature grid */}
        <section className="bg-gradient-to-b from-surface to-white">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <Reveal className="max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Everything you need to launch</h2>
              <p className="mt-3 text-lg text-muted-foreground">Focused on the essentials, so you can go live fast.</p>
            </Reveal>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title, text }, i) => (
                <Reveal key={title} delay={i * 70}>
                  <Card className="h-full transition hover:-translate-y-1 hover:shadow-lg hover:shadow-brand-900/5">
                    <CardHeader>
                      <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white">
                        <Icon className="h-5 w-5" aria-hidden />
                      </div>
                      <CardTitle>{title}</CardTitle>
                      <CardDescription>{text}</CardDescription>
                    </CardHeader>
                  </Card>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-16">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-24">
            <Reveal>
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">How it works</h2>
            </Reveal>
            <ol className="mt-12 grid gap-10 md:grid-cols-3">
              {steps.map((s, i) => (
                <Reveal key={s.n} delay={i * 120}>
                  <li className="relative">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-lg font-semibold text-white shadow-lg shadow-brand-600/30">
                      {s.n}
                    </span>
                    <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
                    <p className="mt-2 text-muted-foreground">{s.text}</p>
                  </li>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-16 bg-gradient-to-br from-brand-700 to-brand-900">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-24">
            <div className="mx-auto max-w-md text-center text-white">
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Simple pricing for creators</h2>
              <p className="mt-3 text-brand-100">One plan. No commission on your sales.</p>
            </div>
            <Reveal>
              <Card className="mx-auto mt-10 max-w-md shadow-2xl shadow-black/20">
                <CardHeader className="text-center">
                  <CardTitle className="text-lg">Creator</CardTitle>
                  <p className="mt-2 text-5xl font-semibold tracking-tight">
                    {site.price.amount}
                    <span className="text-base font-normal text-muted-foreground"> / {site.price.period}</span>
                  </p>
                  {site.price.isPlaceholder && (
                    <CardDescription>Example price. Final pricing will be announced before launch.</CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {planPoints.map((p) => (
                      <li key={p} className="flex items-start gap-3 text-sm">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
                        {p}
                      </li>
                    ))}
                  </ul>
                  <Link href="/signup" className={`${buttonVariants()} mt-6 h-12 w-full text-base`}>
                    Get started
                  </Link>
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Payments are handled by Razorpay
                  </p>
                </CardContent>
              </Card>
            </Reveal>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-16">
          <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6 md:py-24">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Frequently asked questions</h2>
            <Accordion className="mt-8">
              {faqs.map((f, i) => (
                <AccordionItem key={f.q} value={`faq-${i}`}>
                  <AccordionTrigger>{f.q}</AccordionTrigger>
                  <AccordionContent>{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        {/* Final CTA */}
        <section className="relative overflow-hidden bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 text-white">
          <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-highlight/25 blur-3xl motion-safe:animate-blob" />
          <div className="relative mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
            <BookOpen className="mx-auto h-10 w-10 text-highlight" aria-hidden />
            <h2 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">Ready to launch your first course?</h2>
            <p className="mt-3 text-lg text-brand-100">Create your account and go live in under 30 minutes.</p>
            <Link href="/signup" className={`${buttonVariants({ variant: "secondary" })} mt-8 h-12 px-7 text-base`}>
              Start selling your course
            </Link>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </>
  );
}
