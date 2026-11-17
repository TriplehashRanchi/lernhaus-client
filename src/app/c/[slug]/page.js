import { cache, Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Tag } from "lucide-react";
import { dynamicRequest, getPublicCreator, listPublicOffers } from "@/lib/public";
import { formatInr } from "@/lib/money";
import { richToText } from "@/lib/rich-text";
import { EmptyState } from "@/components/empty-state";
import { FullPageSpinner } from "@/components/ui/spinner";
import { PublicFrame } from "@/components/public/frame";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const load = cache(async (slug) => {
  await dynamicRequest();
  const creator = await getPublicCreator(slug);
  if (!creator) return null;
  return { creator, offers: await listPublicOffers(creator.id) };
});

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) return { title: "Not found", robots: { index: false } };
  const { creator } = data;
  const description = creator.bio ? richToText(creator.bio, 160) : `Courses and offers by ${creator.displayName}.`;
  return {
    title: creator.displayName,
    description,
    openGraph: { title: creator.displayName, description, images: creator.avatarUrl ? [creator.avatarUrl] : undefined },
  };
}

async function Storefront({ params }) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  const { creator, offers } = data;
  const initials = creator.displayName
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <PublicFrame>
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <header className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:text-left">
        <Avatar className="size-24">
          {creator.avatarUrl && <AvatarImage src={creator.avatarUrl} alt="" />}
          <AvatarFallback className="bg-brand-100 text-2xl font-semibold text-brand-700">{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-semibold tracking-tight">{creator.displayName}</h1>
          {creator.bio && <p className="mt-2 max-w-2xl whitespace-pre-line break-words text-muted-foreground">{creator.bio}</p>}
        </div>
      </header>

      <h2 className="mb-4 mt-12 text-xl font-semibold">Offers</h2>
      {offers.length === 0 ? (
        <EmptyState icon={Tag} title="Nothing for sale yet" description="This creator has not published an offer yet. Check back soon." />
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {offers.map((o) => {
            const free = o.type === "FREE";
            const showCompare = !free && o.compareAtPriceInr != null && o.compareAtPriceInr > o.priceInr;
            return (
              <li key={o.id}>
                <Link
                  href={`/c/${creator.slug}/${o.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-background transition hover:shadow-md"
                >
                  <div className="aspect-video w-full bg-muted">
                    {o.coverUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={o.coverUrl} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="break-words text-lg font-semibold leading-snug group-hover:text-brand-700">{o.title}</h3>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{richToText(o.description, 120)}</p>
                    <p className="mt-auto pt-4">
                      {showCompare && <span className="mr-2 text-sm text-muted-foreground line-through">{formatInr(o.compareAtPriceInr)}</span>}
                      <span className="text-xl font-semibold">{free ? "Free" : formatInr(o.priceInr)}</span>
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
    </PublicFrame>
  );
}

export default function StorefrontPage({ params }) {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Storefront params={params} />
    </Suspense>
  );
}
