import { BookOpen, IndianRupee, MessagesSquare, Rocket } from "lucide-react";
import { HomeHeader, Hero, Stats } from "@/components/marketing/home/hero";
import { TabStage } from "@/components/marketing/home/tab-stage";
import { AllInOne, Bento, FinalCta } from "@/components/marketing/home/sections";
import { ExamplesCarousel } from "@/components/marketing/home/carousel";
import { Faq } from "@/components/marketing/home/faq";
import {
  CommunityVisual,
  CoursesVisual,
  GrowthVisual,
  PaymentsVisual,
} from "@/components/marketing/home/mockups";
import { SplitHeading } from "@/components/marketing/home/motion";
import { commissionPercent, holdDays, minPayoutPaise } from "@/lib/payments";
import { site } from "@/lib/site";

const TABS = [
  {
    key: "courses",
    label: "Courses",
    icon: <BookOpen />,
    eyebrow: "Teach your way",
    title: "Turn what you know into a course people finish",
    text: "Organise sections and lessons, mix in any kind of lesson, and let students pick up right where they left off.",
    points: ["Video, YouTube, PDF, audio, image and text lessons", "Free preview lessons", "Unlock sections on a schedule"],
    visual: <CoursesVisual />,
  },
  {
    key: "community",
    label: "Community",
    icon: <MessagesSquare />,
    eyebrow: "Keep them coming back",
    title: "Give your students a room they don’t want to leave",
    text: "A community for your school, questions on every chapter, and points and badges that make finishing feel good.",
    points: ["Community posts", "Questions and answers on each chapter", "Points, badges and a leaderboard"],
    visual: <CommunityVisual />,
  },
  {
    key: "payments",
    label: "Payments",
    icon: <IndianRupee />,
    eyebrow: "Get paid in rupees",
    title: "Get paid the way India pays",
    text: "Students pay by UPI, card or net banking and get access straight away. You see every sale and withdraw your earnings to your bank.",
    points: ["Checkout without an account", "Coupons and bundles", "Earnings and payouts in one place"],
    visual: <PaymentsVisual />,
  },
  {
    key: "growth",
    label: "Growth",
    icon: <Rocket />,
    eyebrow: "Grow without a team",
    title: "Let the school market itself",
    text: "Affiliates bring in new students, emails go out on their own, and certificates get shared.",
    points: ["Affiliate links with a share of each sale", "Automatic emails", "Certificates for every finisher"],
    visual: <GrowthVisual />,
  },
];

export default function Home() {
  const commission = commissionPercent();
  const numbers = { commission, holdDays: holdDays(), minPayout: Math.round(minPayoutPaise() / 100) };

  return (
    <div className="flex-1 bg-white text-[var(--ink)]">
      <HomeHeader />
      <main>
        <Hero />
        <Stats commission={commission} />

        <section aria-labelledby="pillars-heading" className="relative bg-white pb-16 md:pb-24">
          <div className="mx-auto max-w-5xl px-4 pb-10 sm:px-6 md:pb-14">
            <SplitHeading
              id="pillars-heading"
              parts={["One person can run", { text: "a whole school now.", className: "text-gradient-brand" }]}
              className="justify-center text-center text-[clamp(30px,calc(26.057px+1.5238vw),48px)] font-bold leading-[1.05] tracking-[-0.02em]"
            />
          </div>
          <TabStage tabs={TABS} />
        </section>

        <AllInOne />
        <Bento />
        <ExamplesCarousel />
        <Faq numbers={numbers} />
      </main>
      <FinalCta siteName={site.name} tagline={site.tagline} />
    </div>
  );
}
