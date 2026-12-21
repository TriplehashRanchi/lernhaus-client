import { CheckCheck } from "lucide-react";
import { WhatsappLogo } from "@phosphor-icons/react/dist/ssr";
import { requireModule } from "@/lib/auth";

export const metadata = { title: "WhatsApp automation" };

// One message in the phone. `step` picks when it pops in (see the wa-* rules in globals.css).
function Bubble({ step, time, children }) {
  return (
    <div className={`wa-bubble wa-b${step} max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-[13px] leading-snug text-slate-800 shadow-sm`}>
      {children}
      <span className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-400">
        {time}
        <CheckCheck className="h-3 w-3 text-sky-500" aria-hidden />
      </span>
    </div>
  );
}

// "Coming soon": a made-up chat that plays in a loop. Decoration only, so screen readers skip the phone.
export default async function WhatsappAutomationPage() {
  await requireModule("automations", "/dashboard/automations/whatsapp");

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="sr-only">WhatsApp automation</h1>
      <section className="wa-hero relative isolate overflow-hidden rounded-3xl px-6 py-12 text-white sm:px-10 lg:py-16">
        {/* Moving glows and a faint grid behind everything. */}
        <div aria-hidden className="wa-grid absolute inset-0 -z-10" />
        <div aria-hidden className="animate-blob absolute -left-24 -top-24 -z-10 h-80 w-80 rounded-full bg-[#25d366]/25 blur-3xl" />
        <div aria-hidden className="animate-blob absolute -bottom-28 right-0 -z-10 h-96 w-96 rounded-full bg-emerald-400/15 blur-3xl [animation-delay:-7s]" />

        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div>
            <p className="wa-rise inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-sm font-semibold backdrop-blur">
              <span className="relative flex h-2.5 w-2.5">
                <span className="wa-ping absolute inset-0 rounded-full bg-[#25d366]" />
                <span className="relative h-2.5 w-2.5 rounded-full bg-[#25d366]" />
              </span>
              Coming soon
            </p>

            <h2 className="wa-rise mt-6 text-4xl font-bold leading-[1.1] tracking-tight [--delay:0.1s] sm:text-5xl">
              WhatsApp automation
              <span className="wa-shine block">is on its way.</span>
            </h2>

            <p className="wa-rise mt-5 text-lg text-white/70 [--delay:0.2s]">Your automatic messages, soon on WhatsApp.</p>
          </div>

          {/* The phone: a chat that writes itself, again and again. */}
          <div aria-hidden className="relative mx-auto w-full max-w-[19rem]">
            <div className="animate-float-slow rounded-[2.4rem] border border-white/15 bg-slate-950 p-2.5 shadow-2xl shadow-black/50">
              <div className="overflow-hidden rounded-[1.9rem] bg-[#efe7dd]">
                <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
                    <WhatsappLogo weight="fill" className="h-5 w-5 text-white" />
                  </span>
                  <div className="leading-tight">
                    <p className="text-sm font-semibold text-white">Your academy</p>
                    <p className="text-[11px] text-white/70">online</p>
                  </div>
                </div>

                <div className="flex h-[19rem] flex-col gap-2.5 px-3 py-4">
                  <Bubble step={1} time="6:30 PM">
                    Your workshop starts in 30 minutes 👋
                  </Bubble>
                  <div className="wa-bubble wa-b2 max-w-[85%] rounded-2xl rounded-tl-sm bg-white p-1.5 shadow-sm">
                    <span className="block rounded-xl bg-[#25d366] px-3 py-2 text-center text-[13px] font-semibold text-white">Join the workshop</span>
                  </div>
                  <div className="relative">
                    <span className="wa-typing absolute left-0 top-0 flex items-center gap-1 rounded-2xl rounded-tl-sm bg-white px-3 py-3 shadow-sm">
                      <i className="wa-dot" />
                      <i className="wa-dot [animation-delay:0.15s]" />
                      <i className="wa-dot [animation-delay:0.3s]" />
                    </span>
                    <Bubble step={3} time="6:42 PM">
                      Payment received ✅
                    </Bubble>
                  </div>
                  <Bubble step={4} time="7:05 PM">
                    Halfway there. Keep going! 🎉
                  </Bubble>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
