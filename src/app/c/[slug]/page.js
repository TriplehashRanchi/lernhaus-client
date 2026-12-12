import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import { dynamicRequest, getPublicCreator, getStorefrontLayout, getViewer } from "@/lib/public";
import { richToText } from "@/lib/rich-text";
import { PublicFrame } from "@/components/public/frame";
import { StorefrontView } from "@/components/public/storefront-view";
import Loading from "./loading";

// The creator's storefront: who they are, and every offer that is on sale.

const load = cache(async (slug) => {
  await dynamicRequest();
  const creator = await getPublicCreator(slug);
  if (!creator) return null;
  const [sections, viewer] = await Promise.all([getStorefrontLayout(creator.id), getViewer(creator.userId)]);
  return { creator, sections, viewer };
});

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) return { title: "Not found", robots: { index: false } };
  const { creator } = data;
  const title = creator.displayName;
  const description = creator.tagline || richToText(creator.bio, 160) || `Courses and communities by ${creator.displayName}`;
  const image = creator.coverUrl || creator.avatarUrl;
  return {
    title,
    description,
    // The shared demo school is not for search engines.
    robots: creator.isDemo ? { index: false } : undefined,
    openGraph: { title, description, type: "profile", images: image ? [image] : undefined },
    twitter: { card: image ? "summary_large_image" : "summary", title, description },
  };
}


async function Storefront({ params }) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  const { creator, sections, viewer } = data;

  return (
    <PublicFrame>
      <StorefrontView creator={creator} sections={sections} viewer={viewer} />
    </PublicFrame>
  );
}

export default function StorefrontPage({ params }) {
  return (
    <Suspense fallback={<Loading />}>
      <Storefront params={params} />
    </Suspense>
  );
}
