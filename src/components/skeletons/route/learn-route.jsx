"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { CommunityFrameSkeleton, StudentShellSkeleton } from "@/components/ui/page-skeletons";
import { CommunityRouteSkeleton } from "./community-route";
import { routeSkeleton } from "./pick";
import Home from "@/app/learn/(shell)/loading";
import Course from "@/app/learn/(shell)/[courseId]/loading";
import Achievements from "@/app/learn/(shell)/achievements/loading";
import Affiliate from "@/app/learn/(shell)/affiliate/loading";
import Certificates from "@/app/learn/(shell)/certificates/loading";
import Lesson from "@/app/learn/[courseId]/[lessonId]/loading";
import Account from "@/app/learn/(shell)/account/loading";
import AccountProfile from "@/app/learn/(shell)/account/profile/loading";
import AccountPurchases from "@/app/learn/(shell)/account/purchases/loading";
import AccountDelete from "@/app/learn/(shell)/account/delete/loading";

// Student pages sit in a sidebar frame (learn/(shell)/layout.js); a lesson and the community have their own.
const inShell = (Page) =>
  function ShellPage() {
    return (
      <StudentShellSkeleton>
        <Page />
      </StudentShellSkeleton>
    );
  };

function Community() {
  return (
    <CommunityFrameSkeleton>
      <CommunityRouteSkeleton />
    </CommunityFrameSkeleton>
  );
}

const HomePage = inShell(Home);
const ROUTES = [
  [/^\/learn$/, HomePage],
  [/^\/learn\/community(\/.*)?$/, Community],
  [/^\/learn\/achievements$/, inShell(Achievements)],
  [/^\/learn\/affiliate$/, inShell(Affiliate)],
  [/^\/learn\/certificates$/, inShell(Certificates)],
  [/^\/learn\/account$/, inShell(Account)],
  [/^\/learn\/account\/profile$/, inShell(AccountProfile)],
  [/^\/learn\/account\/purchases$/, inShell(AccountPurchases)],
  [/^\/learn\/account\/delete$/, inShell(AccountDelete)],
  [/^\/learn\/[^/]+\/[^/]+$/, Lesson],
  [/^\/learn\/[^/]+$/, inShell(Course)],
];

function Chosen() {
  return routeSkeleton(usePathname(), ROUTES, HomePage);
}

// What goes under the student top bar for the page at the current address, while the student frame loads.
export function LearnRouteSkeleton() {
  return (
    <Suspense fallback={<StudentShellSkeleton />}>
      <Chosen />
    </Suspense>
  );
}
