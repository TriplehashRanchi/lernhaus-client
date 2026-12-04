"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { EditorSkeleton } from "@/components/ui/page-skeletons";
import { routeSkeleton } from "./pick";
import Automation from "@/app/dashboard/(editor)/automations/[kind]/loading";
import CertificateNew from "@/app/dashboard/(editor)/certificates/new/loading";
import CertificateEdit from "@/app/dashboard/(editor)/certificates/[courseId]/loading";
import CourseEditor from "@/app/dashboard/(editor)/courses/[id]/loading";
import CoursePreview from "@/app/dashboard/(editor)/courses/[id]/preview/loading";
import LessonPreview from "@/app/dashboard/(editor)/courses/[id]/preview/[lessonId]/loading";
import OfferNew from "@/app/dashboard/(editor)/offers/new/loading";
import OfferEdit from "@/app/dashboard/(editor)/offers/[id]/loading";
import StorefrontEdit from "@/app/dashboard/(editor)/storefront/edit/loading";

const ROUTES = [
  [/^\/dashboard\/automations\/[^/]+$/, Automation],
  [/^\/dashboard\/certificates\/new$/, CertificateNew],
  [/^\/dashboard\/certificates\/[^/]+$/, CertificateEdit],
  [/^\/dashboard\/courses\/[^/]+\/preview\/[^/]+$/, LessonPreview],
  [/^\/dashboard\/courses\/[^/]+\/preview$/, CoursePreview],
  [/^\/dashboard\/courses\/[^/]+$/, CourseEditor],
  [/^\/dashboard\/offers\/new$/, OfferNew],
  [/^\/dashboard\/offers\/[^/]+$/, OfferEdit],
  [/^\/dashboard\/storefront\/edit$/, StorefrontEdit],
];

function Chosen() {
  return routeSkeleton(usePathname(), ROUTES, EditorSkeleton);
}

// The skeleton of the full-screen editor at the current address, while the editor gate checks the creator.
export function EditorRouteSkeleton() {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <Chosen />
    </Suspense>
  );
}
