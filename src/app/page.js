import { BookOpen, IndianRupee, MessagesSquare, Rocket } from "lucide-react";
import { HomeHeader, Hero, Stats } from "@/components/marketing/home/hero";
import { CommunityApp } from "@/components/marketing/home/community-app";
import { CourseApp } from "@/components/marketing/home/course-app";
import { TabStage } from "@/components/marketing/home/tab-stage";
import { AllInOne, Bento, FinalCta } from "@/components/marketing/home/sections";
import { ExamplesCarousel } from "@/components/marketing/home/carousel";
import { Faq } from "@/components/marketing/home/faq";
import { GrowthApp, PaymentsApp } from "@/components/marketing/home/business-apps";
import { SplitHeading } from "@/components/marketing/home/motion";
import { commissionPercent, holdDays, minPayoutPaise } from "@/lib/payments";
import { isAcademy, site } from "@/lib/site";
import { AcademyHome, academyHomeMetadata } from "@/components/public/academy-home";

const TABS = [
  {
    key: "community",
    label: "Community",
    icon: <MessagesSquare />,
    title: "Turn your audience into a room they love",
    text: "A community for your school, questions on every chapter, and points and badges that make finishing feel good.",
    visual: <CommunityApp />,
  },
  {
    key: "courses",
    label: "Courses",
    icon: <BookOpen />,
    title: "Turn what you know into a course people finish",
    text: "Organise sections and lessons, mix in any kind of lesson, and let students pick up right where they left off.",
    visual: <CourseApp />,
  },
  {
    key: "payments",
    label: "Payments",
    icon: <IndianRupee />,
    title: "Get paid the way India pays",
    text: "Students pay by UPI, card or net banking and get access straight away. You see every sale and withdraw your earnings to your bank.",
    visual: <PaymentsApp />,
  },
  {
    key: "growth",
    label: "Growth",
    icon: <Rocket />,
    title: "Let the school market itself",
    text: "Affiliates bring in new students, emails go out on their own, and certificates get shared.",
    visual: <GrowthApp />,
  },
];

// An academy (white-label) shows its school; the marketplace shows this page.
export async function generateMetadata() {
  return isAcademy() ? academyHomeMetadata() : {};
}

export default function Home() {
  if (isAcademy()) return <AcademyHome />;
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
