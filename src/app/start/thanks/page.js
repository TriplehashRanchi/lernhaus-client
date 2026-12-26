import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarCheck, Check, MessageCircle } from "lucide-react";
import { TextLogo } from "@/components/logo";
import { isAcademy } from "@/lib/site";

export const metadata = {
  title: { absolute: "You're in! Pick a time for your demo" },
  robots: { index: false },
};

// Where the booking calendar and the WhatsApp number are set (public values: they are shown to visitors).
const BOOKING_URL = process.env.NEXT_PUBLIC_DEMO_BOOKING_URL?.trim() || "https://cal.hashboard.in/connect8394/academypilot-demo-call";
const WHATSAPP = (process.env.NEXT_PUBLIC_DEMO_WHATSAPP ?? "").replace(/\D/g, "");

// After the form: pick a time for the demo call.
export default function ThanksPage() {
  if (isAcademy()) notFound();
  const dev = process.env.NODE_ENV !== "production";
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0b0908] px-4 py-10 text-white sm:px-6">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="lp-grid absolute inset-0" />
        <div className="animate-blob absolute left-1/2 top-0 h-[420px] w-[620px] -translate-x-1/2 rounded-full bg-brand-600/35 blur-[120px]" />
      </div>
      <div className="relative mx-auto max-w-3xl">
        <Link href="/" aria-label="Home" className="block w-fit">
          <TextLogo tone="light" className="h-9" />
        </Link>

        <div className="mt-12 text-center">
          <span className="lp-pop mx-auto flex size-20 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 via-brand-500 to-brand-600 shadow-lg shadow-brand-600/40">
            <Check className="size-10 text-white" strokeWidth={3} />
          </span>
          <h1 className="home-rise mt-8 text-[clamp(32px,calc(24px+2.4vw),52px)] font-bold leading-tight tracking-tight" style={{ "--delay": "0.2s" }}>
            You’re in. <span className="text-gradient-amber">Pick a time for your demo.</span>
          </h1>
          <p className="home-rise mx-auto mt-4 max-w-lg text-lg text-white/70" style={{ "--delay": "0.35s" }}>
            Choose a slot that suits you below. We’ll show you the platform live and help you plan your first course.
          </p>
        </div>

        <div className="home-rise mt-10 overflow-hidden rounded-3xl border border-white/15 bg-white shadow-2xl shadow-black/50" style={{ "--delay": "0.5s" }}>
          {BOOKING_URL ? (
            <iframe title="Book your demo call" src={BOOKING_URL} className="h-[720px] w-full" loading="lazy" />
          ) : (
            dev && (
              <div className="flex h-72 flex-col items-center justify-center gap-3 px-6 text-center text-slate-600">
                <CalendarCheck className="size-10 text-brand-600" />
                <p className="font-semibold text-slate-900">The booking calendar goes here</p>
                <p className="max-w-sm text-sm">Set NEXT_PUBLIC_DEMO_BOOKING_URL to your Calendly or Cal.com link. This note only shows while developing.</p>
              </div>
            )
          )}
        </div>

        {WHATSAPP && (
          <div className="mt-8 text-center">
            <a
              href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent("Hi, I just booked a demo and have a question.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/5 px-7 text-base font-semibold text-white backdrop-blur transition hover:bg-white/15"
            >
              <MessageCircle className="size-5 text-green-400" /> Questions? Chat with us on WhatsApp
            </a>
          </div>
        )}
        <p className="mt-10 text-center text-sm text-white/50">
          While you wait, <Link href="/demo" className="text-amber-300 underline-offset-4 hover:underline">look around the demo school</Link>.
        </p>
      </div>
    </main>
  );
}
