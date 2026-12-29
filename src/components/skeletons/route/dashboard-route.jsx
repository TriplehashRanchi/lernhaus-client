"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { AffiliateTabs } from "@/components/affiliates/shared";
import { Busy, DashboardContentSkeleton } from "@/components/ui/page-skeletons";
import { routeSkeleton } from "./pick";
import Home from "@/app/dashboard/(shell)/loading";
import Courses from "@/app/dashboard/(shell)/courses/loading";
import Offers from "@/app/dashboard/(shell)/offers/loading";
import Orders from "@/app/dashboard/(shell)/orders/loading";
import Students from "@/app/dashboard/(shell)/students/loading";
import Earnings from "@/app/dashboard/(shell)/earnings/loading";
import Coupons from "@/app/dashboard/(shell)/coupons/loading";
import Certificates from "@/app/dashboard/(shell)/certificates/loading";
import Affiliates from "@/app/dashboard/(shell)/affiliates/loading";
import AffiliatePayouts from "@/app/dashboard/(shell)/affiliates/payouts/loading";
import AffiliatePeople from "@/app/dashboard/(shell)/affiliates/people/loading";
import AffiliateSettings from "@/app/dashboard/(shell)/affiliates/settings/loading";
import Automations from "@/app/dashboard/(shell)/automations/loading";
import WhatsappTemplates from "@/app/dashboard/(shell)/automations/whatsapp/templates/loading";
import WhatsappTemplateNew from "@/app/dashboard/(shell)/automations/whatsapp/templates/new/loading";
import WhatsappEvents from "@/app/dashboard/(shell)/automations/whatsapp/events/loading";
import WhatsappAccount from "@/app/dashboard/(shell)/automations/whatsapp/account/loading";
import Gamification from "@/app/dashboard/(shell)/gamification/loading";
import Badges from "@/app/dashboard/(shell)/gamification/badges/loading";
import Leaderboard from "@/app/dashboard/(shell)/gamification/leaderboard/loading";
import GamificationSettings from "@/app/dashboard/(shell)/gamification/settings/loading";
import Storefront from "@/app/dashboard/(shell)/storefront/loading";
import Settings from "@/app/dashboard/(shell)/settings/loading";
import SettingsAccount from "@/app/dashboard/(shell)/settings/account/loading";
import SettingsPayout from "@/app/dashboard/(shell)/settings/payout/loading";
import SettingsProfile from "@/app/dashboard/(shell)/settings/profile/loading";
import Usage from "@/app/dashboard/(shell)/usage/loading";
import UsagePayments from "@/app/dashboard/(shell)/usage/payments/loading";
import SettingsTeam from "@/app/dashboard/(shell)/settings/team/loading";

// The affiliate pages sit under a shared title and tabs (affiliates/layout.js).
const underAffiliates = (Page) =>
  function AffiliatesPage() {
    return (
      <div className="mx-auto max-w-7xl space-y-5">
        <h1 className="text-2xl font-semibold tracking-tight">Affiliates</h1>
        <AffiliateTabs />
        <Page />
      </div>
    );
  };

const ROUTES = [
  [/^\/dashboard$/, Home],
  [/^\/dashboard\/courses$/, Courses],
  [/^\/dashboard\/offers$/, Offers],
  [/^\/dashboard\/orders$/, Orders],
  [/^\/dashboard\/students$/, Students],
  [/^\/dashboard\/earnings$/, Earnings],
  [/^\/dashboard\/coupons$/, Coupons],
  [/^\/dashboard\/certificates$/, Certificates],
  [/^\/dashboard\/affiliates$/, underAffiliates(Affiliates)],
  [/^\/dashboard\/affiliates\/payouts$/, underAffiliates(AffiliatePayouts)],
  [/^\/dashboard\/affiliates\/people$/, underAffiliates(AffiliatePeople)],
  [/^\/dashboard\/affiliates\/settings$/, underAffiliates(AffiliateSettings)],
  [/^\/dashboard\/automations$/, Automations],
  [/^\/dashboard\/automations\/whatsapp(\/templates)?$/, WhatsappTemplates],
  [/^\/dashboard\/automations\/whatsapp\/templates\/new$/, WhatsappTemplateNew],
  [/^\/dashboard\/automations\/whatsapp\/events$/, WhatsappEvents],
  [/^\/dashboard\/automations\/whatsapp\/account$/, WhatsappAccount],
  [/^\/dashboard\/gamification$/, Gamification],
  [/^\/dashboard\/gamification\/badges$/, Badges],
  [/^\/dashboard\/gamification\/leaderboard$/, Leaderboard],
  [/^\/dashboard\/gamification\/settings$/, GamificationSettings],
  [/^\/dashboard\/storefront$/, Storefront],
  [/^\/dashboard\/usage$/, Usage],
  [/^\/dashboard\/usage\/payments$/, UsagePayments],
  [/^\/dashboard\/settings$/, Settings],
  [/^\/dashboard\/settings\/account$/, SettingsAccount],
  [/^\/dashboard\/settings\/team$/, SettingsTeam],
  [/^\/dashboard\/settings\/payout$/, SettingsPayout],
  [/^\/dashboard\/settings\/profile$/, SettingsProfile],
];

function Generic() {
  return (
    <Busy>
      <DashboardContentSkeleton />
    </Busy>
  );
}

function Chosen() {
  return routeSkeleton(usePathname(), ROUTES, Generic);
}

// The skeleton of the dashboard page at the current address, for the dashboard frame while it loads.
export function DashboardRouteSkeleton() {
  return (
    <Suspense fallback={<Generic />}>
      <Chosen />
    </Suspense>
  );
}
