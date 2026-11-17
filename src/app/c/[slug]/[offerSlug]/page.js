import { cache, Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText, Headphones, ImageIcon, Link2, Play } from "lucide-react";
import { dynamicRequest, getPublicCreator, getPublicOffer, getViewer } from "@/lib/public";
import { formatInr } from "@/lib/money";
import { richToText, sanitizeRichText } from "@/lib/rich-text";
import { site } from "@/lib/site";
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
      {showCompare && <span className="mr-3 text-lg text-muted-foreground line-through">{formatInr(offer.compareAtPriceInr)}</span>}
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
  const year = new Date().getFullYear();
  // A compact list for the payment panel, so buyers see what they get right beside the form.
  const included = offer.items.map(({ course }) => ({
    id: course.id,
    title: course.title,
    sections: course.modules.length,
    lessons: course.modules.reduce((n, m) => n + m.lessons.length, 0),
  }));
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

      {/* Two halves: the offer on white, the payment panel on grey. */}
      <div className="grid min-h-screen lg:grid-cols-2">
        <article className="relative bg-background px-6 pb-28 pt-24 lg:flex lg:justify-end lg:px-12 lg:pb-12">
          <Link
            href={`/c/${creator.slug}`}
            aria-label={`${creator.displayName}'s page`}
            className="absolute left-5 top-5"
          >
            <Avatar className="size-11">
              {creator.avatarUrl && <AvatarImage src={creator.avatarUrl} alt="" />}
              <AvatarFallback className="bg-brand-600 text-sm font-semibold text-white">{initials}</AvatarFallback>
            </Avatar>
          </Link>

          <div className="flex w-full max-w-[34rem] min-w-0 flex-col">
            <h1 className="break-words text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{offer.title}</h1>
            <p className="mt-3 text-sm text-muted-foreground">
              By{" "}
              <Link href={`/c/${creator.slug}`} className="font-medium text-foreground hover:underline">
                {creator.displayName}
              </Link>
            </p>
            <Price offer={offer} className="mt-3" />

            {offer.coverUrl && (
              <div className="mt-6 aspect-video w-full overflow-hidden rounded-lg bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={offer.coverUrl} alt="" className="h-full w-full object-cover" />
              </div>
            )}

            {offer.description && (
              <div
                className="rich-text mt-6 break-words text-base leading-relaxed"
                // Sanitised when saved and again here.
                dangerouslySetInnerHTML={{ __html: sanitizeRichText(offer.description) }}
              />
            )}

            <Included offer={offer} />

            {creator.bio && (
              <section aria-labelledby="about-creator" className="mt-10">
                <h2 id="about-creator" className="text-xl font-semibold">
                  About {creator.displayName}
                </h2>
                <p className="mt-2 whitespace-pre-line break-words text-sm text-muted-foreground">{creator.bio}</p>
              </section>
            )}

            <footer className="mt-12 border-t border-border pt-5 text-xs text-muted-foreground">
              <p>
                By continuing you agree to share the details entered on this page with {creator.displayName} (the owner of
                this page) and Razorpay, our payment partner, to process your purchase.
              </p>
              <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  © {year} {site.name}
                </span>
                <Link href="/privacy" className="underline hover:text-foreground">
                  Privacy
                </Link>
                <Link href="/terms" className="underline hover:text-foreground">
                  Terms
                </Link>
                <Link href="/refund" className="underline hover:text-foreground">
                  Refunds
                </Link>
              </p>
            </footer>
          </div>
        </article>

        <aside className="bg-slate-50 px-6 pb-28 pt-10 lg:border-l lg:border-border lg:px-12 lg:pb-12 lg:pt-16">
          <div className="w-full max-w-[34rem] lg:sticky lg:top-16">
            <CheckoutCard
              offerId={offer.id}
              title={offer.title}
              type={offer.type}
              priceInr={offer.priceInr}
              compareAtPriceInr={offer.compareAtPriceInr}
              included={included}
              viewer={viewer.user ? { name: viewer.user.name, email: viewer.user.email, phone: viewer.user.phone } : null}
              disabledReason={published ? "" : "This is a preview. Publish the offer to let people buy it."}
            />
          </div>
        </aside>
      </div>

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
