"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { Busy, DashboardContentSkeleton } from "@/components/ui/page-skeletons";
import { routeSkeleton } from "./pick";
import Overview from "@/app/admin/loading";
import Creators from "@/app/admin/creators/loading";
import Orders from "@/app/admin/orders/loading";
import Payouts from "@/app/admin/payouts/loading";
import Usage from "@/app/admin/usage/loading";

const ROUTES = [
  [/^\/admin$/, Overview],
  [/^\/admin\/creators$/, Creators],
  [/^\/admin\/orders$/, Orders],
  [/^\/admin\/payouts$/, Payouts],
  [/^\/admin\/usage$/, Usage],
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

// The skeleton of the admin page at the current address (inside the admin frame's max-w-7xl column).
export function AdminRouteSkeleton() {
  return (
    <div className="mx-auto max-w-7xl">
      <Suspense fallback={<Generic />}>
        <Chosen />
      </Suspense>
    </div>
  );
}
