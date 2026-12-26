import Script from "next/script";
import { Check } from "lucide-react";
import { TextLogo } from "@/components/logo";

export const metadata = {
  title: { absolute: "Your demo is booked | AcademyPilot" },
  robots: { index: false },
};

// Hascal sends people here after a booking. Purchase = a booked demo call, counted once per tab.
const PURCHASE = `(function send(n){
  if (!window.fbq) { if (n < 50) setTimeout(function(){ send(n + 1); }, 200); return; }
  try { if (sessionStorage.getItem("ap_purchase")) return; sessionStorage.setItem("ap_purchase", "1"); } catch (e) {}
  window.fbq("track", "Purchase", { value: 1, currency: "INR" });
})(0);`;

export default function BookedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0b0908] px-6 py-12 text-center text-white">
      <Script id="meta-purchase" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: PURCHASE }} />
      <div className="max-w-lg">
        <TextLogo tone="light" className="mx-auto h-9" />
        <span className="mx-auto mt-10 flex size-20 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 via-brand-500 to-brand-600">
          <Check className="size-10 text-white" strokeWidth={3} />
        </span>
        <h1 className="mt-8 text-3xl font-bold tracking-tight">Your demo call is booked.</h1>
        <p className="mt-4 text-lg text-white/70">Check your email for the Google Meet link and time.</p>
      </div>
    </main>
  );
}
