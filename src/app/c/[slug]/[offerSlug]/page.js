import { cache, Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText, Headphones, ImageIcon, Link2, Play } from "lucide-react";
import { dynamicRequest, getPublicCreator, getPublicOffer, getViewer } from "@/lib/public";
import { formatInr } from "@/lib/money";
import { richToText, sanitizeRichText } from "@/lib/rich-text";
import { CheckoutCard } from "@/components/public/checkout-card";
import { FullPageSpinner } from "@/components/ui/spinner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const lessonIcon = { VIDEO: Play, TEXT: FileText, LINK: Link2, AUDIO: Headphones, IMAGE: ImageIcon, PDF: FileText };

// One lookup per request, shared by the page and its metadata.
const load = cache(async (slug, offerSlug) => {
  await dynamicRequest();
  const creator = await getPublicCreator(slug);
  if (!creator) return null;
  const viewer = await getViewer(creator.userId);
  const offer = await getPublicOffer(creator.id, offerSlug, { isOwner: viewer.isOwner });
  return offer ? { creator, offer, viewer } : null;
});

export async function generateMetadata({ params }) {
  const { slug, offerSlug } = await params;
  const data = await load(slug, offerSlug);
  if (!data) return { title: "Not found", robots: { index: false } };
  const { creator, offer } = data;
  const title = `${offer.title} by ${creator.displayName}`;
  const description = richToText(offer.description, 160);
  return {
    title,
    description,
    robots: { index: offer.status === "PUBLISHED" },
    openGraph: { title, description, type: "website", images: offer.coverUrl ? [offer.coverUrl] : undefined },
    twitter: { card: offer.coverUrl ? "summary_large_image" : "summary", title, description },
  };
}

function Price({ offer, className }) {
  const free = offer.type === "FREE";
  const showCompare = !free && offer.compareAtPriceInr != null && offer.compareAtPriceInr > offer.priceInr;
  return (
    <p className={className}>
      {showCompare && <span className="mr-3 text-xl text-muted-foreground line-through">{formatInr(offer.compareAtPriceInr)}</span>}
      <span className="text-4xl font-semibold tracking-tight">{free ? "Free" : formatInr(offer.priceInr)}</span>
    </p>
  );
}

function Included({ offer }) {
  if (offer.items.length === 0) return null;
  return (
    <section aria-labelledby="included" className="mt-10">
      <h2 id="included" className="text-xl font-semibold">
        What&apos;s included
      </h2>
      <div className="mt-4 space-y-3">
        {offer.items.map(({ course }) => {
          const lessons = course.modules.reduce((n, m) => n + m.lessons.length, 0);
          return (
            <details key={course.id} open={offer.items.length === 1} className="group rounded-xl border border-border bg-background">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 font-semibold [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 break-words">{course.title}</span>
                <span className="shrink-0 text-sm font-normal text-muted-foreground">
                  {course.modules.length} {course.modules.length === 1 ? "section" : "sections"} · {lessons}{" "}
                  {lessons === 1 ? "lesson" : "lessons"}
                </span>
              </summary>
              <div className="space-y-4 border-t border-border px-4 py-4">
                {course.modules.map((m, i) => (
                  <div key={m.id}>
                    <h3 className="text-sm font-semibold text-slate-700">
                      Section {i + 1}: {m.title}
                    </h3>
                    <ul className="mt-2 space-y-1.5">
                      {m.lessons.map((l) => {
                        const Icon = lessonIcon[l.type] ?? FileText;
                        return (
                          <li key={l.id} className="flex items-center gap-3 text-sm">
                            <Icon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden />
                            <span className="min-w-0 flex-1 break-words">{l.title}</span>
                            {l.isFreePreview && (
                              <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">
                                Free preview
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}

async function OfferContent({ params }) {
  const { slug, offerSlug } = await params;
  const data = await load(slug, offerSlug);
  if (!data) notFound();
  const { creator, offer, viewer } = data;
  const published = offer.status === "PUBLISHED";
  const initials = creator.displayName
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <>
      {!published && (
        <div role="status" className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-sm text-amber-900">
          Preview: this offer is {offer.status.toLowerCase()}, so only you can see this page.{" "}
          <Link href={`/dashboard/offers/${offer.id}`} className="font-semibold underline">
            Back to the editor
          </Link>
        </div>
      )}
      <main className="mx-auto grid max-w-6xl gap-10 px-4 py-8 pb-28 sm:px-6 lg:grid-cols-[minmax(0,1fr)_26rem] lg:pb-12">
        <article className="min-w-0">
          <h1 className="break-words text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{offer.title}</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            By{" "}
            <Link href={`/c/${creator.slug}`} className="font-medium text-foreground hover:underline">
              {creator.displayName}
            </Link>
          </p>
          <Price offer={offer} className="mt-4" />

          {offer.coverUrl && (
            <div className="mt-6 aspect-video w-full overflow-hidden rounded-2xl bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={offer.coverUrl} alt="" className="h-full w-full object-cover" />
            </div>
          )}

          {offer.description && (
            <div
              className="rich-text mt-8 break-words text-base leading-relaxed"
              // Sanitised when saved and again here.
              dangerouslySetInnerHTML={{ __html: sanitizeRichText(offer.description) }}
            />
          )}

          <Included offer={offer} />

          <section aria-labelledby="creator" className="mt-10 rounded-2xl border border-border bg-surface p-5">
            <h2 id="creator" className="sr-only">
              About the creator
            </h2>
            <div className="flex items-start gap-4">
              <Avatar className="size-14">
                {creator.avatarUrl && <AvatarImage src={creator.avatarUrl} alt="" />}
                <AvatarFallback className="bg-brand-100 text-lg font-semibold text-brand-700">{initials}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <Link href={`/c/${creator.slug}`} className="text-lg font-semibold hover:underline">
                  {creator.displayName}
                </Link>
                {creator.bio && <p className="mt-1 whitespace-pre-line break-words text-sm text-muted-foreground">{creator.bio}</p>}
              </div>
            </div>
          </section>
        </article>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <CheckoutCard
            offerId={offer.id}
            title={offer.title}
            type={offer.type}
            priceInr={offer.priceInr}
            compareAtPriceInr={offer.compareAtPriceInr}
            viewer={viewer.user ? { name: viewer.user.name, email: viewer.user.email, phone: viewer.user.phone } : null}
            disabledReason={published ? "" : "This is a preview. Publish the offer to let people buy it."}
          />
        </aside>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-border bg-background px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] lg:hidden">
        <span className="text-xl font-semibold">{offer.type === "FREE" ? "Free" : formatInr(offer.priceInr)}</span>
        <a href="#checkout" className="rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
          {offer.type === "FREE" ? "Get access" : "Buy now"}
        </a>
      </div>
    </>
  );
}

export default function OfferPage({ params }) {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <OfferContent params={params} />
    </Suspense>
  );
}
