import { notFound } from "next/navigation";
import { isAcademy } from "@/lib/site";
import { StickyBar } from "@/components/landing/sticky-bar";
import { Closing, Faq, Fit, Glimpse, Hero, Problem, Proof, Results, Stages, Systems } from "@/components/landing/sections";

export const metadata = {
  title: { absolute: "Launch your online academy | Free demo call" },
  description: "Sell courses, run live workshops and build a community from one platform, and get paid directly. Book a free demo call.",
  // The page is for ads, so search engines are asked to leave it out.
  robots: { index: false },
};

// The landing page the Meta ads send people to. It belongs to the marketplace only.
export default function StartPage() {
  if (isAcademy()) notFound();
  // Real offer end date (ISO, e.g. 2027-01-05T23:59:00+05:30). Without it, no countdown is shown anywhere.
  const ends = process.env.NEXT_PUBLIC_OFFER_ENDS || null;
  // The intro video in the top frame: a YouTube link or a file link. NEXT_PUBLIC_INTRO_VIDEO can replace it.
  const video = process.env.NEXT_PUBLIC_INTRO_VIDEO || "https://youtu.be/2UzM09DdR-g";
  return (
    <main className="bg-white">
      <Hero video={video} ends={ends} />
      <Proof />
      <Problem />
      <Systems />
      <Glimpse />
      <Results />
      <Stages />
      <Fit />
      <Closing ends={ends} />
      <Faq />
      <StickyBar ends={ends} />
    </main>
  );
}
