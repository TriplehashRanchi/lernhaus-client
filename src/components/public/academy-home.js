import { Suspense } from "react";
import StorefrontPage, { generateMetadata as storefrontMetadata } from "@/app/c/[slug]/page";
import Loading from "@/app/c/[slug]/loading";
import { dynamicRequest, getPublicCreator } from "@/lib/public";
import { site } from "@/lib/site";
import { PublicFrame } from "@/components/public/frame";

// An academy's home page is its one school's storefront. Until the owner has set the school up, it says
// the academy is opening soon instead of showing a "not found" page.

const params = () => Promise.resolve({ slug: site.school.slug });

export async function academyHomeMetadata() {
  await dynamicRequest();
  if (!(await getPublicCreator(site.school.slug))) return { title: { absolute: site.name }, description: site.tagline };
  // The home page title is the academy's name alone, not "Name · Name".
  const meta = await storefrontMetadata({ params: params() });
  return { ...meta, title: { absolute: meta.title } };
}

function OpeningSoon() {
  return (
    <PublicFrame>
      <main className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">{site.name}</h1>
        <p className="mt-3 text-muted-foreground">Opening soon. Our courses will be here shortly.</p>
      </main>
    </PublicFrame>
  );
}

async function Home() {
  await dynamicRequest();
  if (!(await getPublicCreator(site.school.slug))) return <OpeningSoon />;
  return <StorefrontPage params={params()} />;
}

export function AcademyHome() {
  return (
    <Suspense fallback={<Loading />}>
      <Home />
    </Suspense>
  );
}
