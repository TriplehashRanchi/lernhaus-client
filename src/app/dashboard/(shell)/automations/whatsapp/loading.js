import { Busy } from "@/components/ui/page-skeletons";

// WhatsApp automation: the dark "coming soon" card with the badge, the two heading lines and the phone.
export default function WhatsappAutomationLoading() {
  return (
    <Busy className="mx-auto max-w-6xl">
      <section className="wa-hero overflow-hidden rounded-3xl px-6 py-12 sm:px-10 lg:py-16">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div>
            <div className="h-9 w-40 animate-pulse rounded-full bg-white/10" />
            <div className="mt-6 h-11 w-full max-w-md animate-pulse rounded-xl bg-white/10 sm:h-12" />
            <div className="mt-3 h-11 w-64 animate-pulse rounded-xl bg-white/10 sm:h-12" />
            <div className="mt-5 h-6 w-full max-w-sm animate-pulse rounded-lg bg-white/10" />
          </div>
          <div className="mx-auto h-[25rem] w-full max-w-[19rem] animate-pulse rounded-[2.4rem] bg-white/10" />
        </div>
      </section>
    </Busy>
  );
}
