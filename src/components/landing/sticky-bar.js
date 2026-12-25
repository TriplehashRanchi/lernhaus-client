import { CtaButton } from "./cta";
import { Countdown } from "./countdown";
import { ShowOnScroll } from "./show-on-scroll";

// The bar pinned to the bottom of the screen. The countdown only appears when a real end date is set.
export function StickyBar({ ends }) {
  return (
    <ShowOnScroll className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0b0908]/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 text-white sm:px-6">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold sm:text-base">Free demo call for coaches</p>
          {ends ? <Countdown ends={ends} compact className="mt-0.5 text-amber-200" /> : <p className="hidden text-sm text-white/60 sm:block">See the platform live and plan your first course.</p>}
        </div>
        <CtaButton small className="shrink-0">Book my call</CtaButton>
      </div>
    </ShowOnScroll>
  );
}
