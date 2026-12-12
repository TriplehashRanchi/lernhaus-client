import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { requireLearner } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPublicCreator, getStorefrontLayout, getViewer } from "@/lib/public";
import { StorefrontView } from "@/components/public/storefront-view";
import Loading from "./loading";

export const metadata = { title: "Storefront" };

// The Storefront tab: the storefront of the school the student joined most recently (the same page as /c/<slug>), shown
// inside the student frame so the menu stays on a phone. Opening an offer goes to its public page.
async function Storefront() {
  await connection(); // the session is per request
  const user = await requireLearner("/learn/storefront");
  const latest = await db.enrollment.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { course: { select: { creator: { select: { slug: true } } } } } });
  const slug = latest?.course.creator.slug;
  const creator = slug ? await getPublicCreator(slug) : null;
  if (!creator) notFound();
  const [sections, viewer] = await Promise.all([getStorefrontLayout(creator.id), getViewer(creator.userId)]);
  return (
    <div className="-mx-4 -my-6 sm:-mx-8 sm:-my-8">
      <StorefrontView creator={creator} sections={sections} viewer={viewer} />
    </div>
  );
}

export default function StorefrontPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Storefront />
    </Suspense>
  );
}
