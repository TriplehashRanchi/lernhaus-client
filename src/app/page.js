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
import { site } from "@/lib/site";

const features = [
  {
    icon: IndianRupee,
    title: "Get paid directly",
    text: "Connect your own Razorpay account. Student payments go straight to you, by UPI, cards or net banking.",
  },
  {
    icon: PlayCircle,
    title: "Protected video",
    text: "Upload lessons with signed, short-lived playback links so your videos are not easy to download or share.",
  },
  {
    icon: BookOpen,
    title: "A simple course builder",
    text: "Organise modules and lessons, add free previews, and schedule lessons to unlock over time.",
  },
  {
    icon: Link2,
    title: "Your own storefront",
    text: "Share one link to your page and each course. Pages are fast and look good when shared.",
  },
  {
    icon: Users,
    title: "Know your students",
    text: "See sales, students and their progress in one dashboard.",
  },
  {
    icon: Smartphone,
    title: "Built for mobile",
    text: "Most learners are on their phones, so everything works well on small screens.",
  },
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
  {
    q: "How do I get paid?",
    a: "You connect your own Razorpay account. Students pay through Razorpay and the money goes directly to you. The platform never holds your funds.",
  },
  {
    q: "Does the platform take a commission on my sales?",
    a: "No. Pricing is a simple monthly subscription, not a cut of your sales.",
  },
  {
    q: "Which payment methods can students use?",
    a: "Whatever your Razorpay account supports, including UPI, cards and net banking.",
  },
  {
    q: "Can I sell a free course?",
    a: "Yes. Free courses skip payment and students get access straight away.",
  },
  {
    q: "How are my videos protected?",
    a: "Videos are served through short-lived signed links, and only enrolled students can play them. No protection stops screen recording completely, but this makes casual downloading and link sharing much harder.",
  },
  {
    q: "Do I need technical skills?",
    a: "No. You can go from sign-up to a live course without writing code or needing a developer.",
  },
];

function CtaButtons({ className = "" }) {
  return (
    <div className={`flex flex-col gap-3 sm:flex-row ${className}`}>
      <Link href="/signup" className={`${buttonVariants()} h-11 px-6 text-base`}>
        Start selling your course
      </Link>
      <Link href="/login" className={`${buttonVariants({ variant: "outline" })} h-11 px-6 text-base`}>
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
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-gradient-to-b from-brand-50 to-background"
          />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-2">
            <div>
              <Badge variant="secondary" className="mb-5">
                Made for creators in India
              </Badge>
              <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
                Turn what you know into a course people pay for.
              </h1>
              <p className="mt-5 max-w-xl text-lg text-muted-foreground">
                Build your course, share one link, and get paid directly by UPI,
                cards or net banking. Your students learn from a clean video
                player with progress tracking.
              </p>
              <CtaButtons className="mt-8" />
              <p className="mt-4 text-sm text-muted-foreground">
                Go from sign-up to a live course in under 30 minutes.
              </p>
            </div>

            {/* Illustrative course card (sample content, not a real course) */}
            <div className="mx-auto w-full max-w-md" aria-hidden>
              <div className="rounded-2xl border border-border bg-card p-4 shadow-xl shadow-brand-900/5">
                <div className="flex aspect-video items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-900">
                  <PlayCircle className="h-14 w-14 text-white/90" />
                </div>
                <div className="mt-4 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">Sample course title</p>
                    <p className="text-sm text-muted-foreground">12 lessons · 3 modules</p>
                  </div>
                  <span className="rounded-md bg-brand-50 px-2.5 py-1 text-sm font-semibold text-brand-700">
                    ₹999
                  </span>
                </div>
                <div className="mt-4 h-2 rounded-full bg-muted">
                  <div className="h-2 w-2/5 rounded-full bg-brand-500" />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Student progress: 40%</p>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-16 border-t border-border bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-tight">Everything you need to sell a course</h2>
              <p className="mt-3 text-muted-foreground">
                Focused on the essentials, so you can launch fast.
              </p>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title, text }) => (
                <Card key={title}>
                  <CardHeader>
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                      <Icon className="h-5 w-5" aria-hidden />
                    </div>
                    <CardTitle>{title}</CardTitle>
                    <CardDescription>{text}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-16">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
            <h2 className="text-3xl font-semibold tracking-tight">How it works</h2>
            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {steps.map((s) => (
                <li key={s.n} className="flex gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 font-semibold text-white">
                    {s.n}
                  </span>
                  <div>
                    <h3 className="font-semibold">{s.title}</h3>
                    <p className="mt-1 text-muted-foreground">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-16 border-t border-border bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
            <div className="mx-auto max-w-md text-center">
              <h2 className="text-3xl font-semibold tracking-tight">Simple pricing for creators</h2>
              <p className="mt-3 text-muted-foreground">
                One plan. No commission on your sales.
              </p>
            </div>
            <Card className="mx-auto mt-10 max-w-md border-brand-500/40 shadow-lg shadow-brand-900/5">
              <CardHeader className="text-center">
                <CardTitle className="text-lg">Creator</CardTitle>
                <p className="mt-2 text-4xl font-semibold tracking-tight">
                  {site.price.amount}
                  <span className="text-base font-normal text-muted-foreground">
                    {" "}/ {site.price.period}
                  </span>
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
                <Link href="/signup" className={`${buttonVariants()} mt-6 h-11 w-full text-base`}>
                  Get started
                </Link>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                  Payments are handled by Razorpay
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-16">
          <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 md:py-20">
            <h2 className="text-3xl font-semibold tracking-tight">Frequently asked questions</h2>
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
        <section className="bg-gradient-to-br from-brand-700 to-brand-900 text-white">
          <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
            <h2 className="text-3xl font-semibold tracking-tight">Ready to launch your first course?</h2>
            <p className="mt-3 text-brand-100">Create your account and go live in under 30 minutes.</p>
            <Link
              href="/signup"
              className={`${buttonVariants({ variant: "secondary" })} mt-8 h-11 px-6 text-base`}
            >
              Start selling your course
            </Link>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </>
  );
}
