import Link from "next/link";
import { BookOpen, ChevronRight, Pencil } from "lucide-react";
import { formatInr } from "@/lib/money";
import { readSocialLinks } from "@/lib/storefront";
import { OffersScroller } from "@/components/public/offers-scroller";
import { ShareButton } from "@/components/public/share-button";
import { SOCIAL_ICONS } from "@/components/public/social-icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

// The creator's storefront (who they are, and every offer on sale), shared by the public page (/c/<slug>, inside the
// public frame) and the student's own Storefront tab (/learn/storefront, inside the student frame).
function initials(name) {
  return name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

function OfferCard({ slug, offer }) {
  const free = offer.type === "FREE";
  const showCompare = !free && offer.compareAtPriceInr != null && offer.compareAtPriceInr > offer.priceInr;
  return (
    <Link
      href={`/c/${slug}/${offer.slug}`}
      className="group flex w-full flex-col rounded-2xl border border-border bg-background p-5 transition hover:border-slate-300"
    >
      <div className="aspect-video w-full overflow-hidden rounded-xl bg-gradient-to-br from-brand-50 to-brand-100">
        {offer.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={offer.coverUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-brand-600/60">
            <BookOpen className="h-10 w-10" aria-hidden />
          </div>
        )}
      </div>

      <h3 className="mt-3.5 line-clamp-2 break-words text-base font-semibold leading-snug tracking-tight">{offer.title}</h3>

      <div className="mt-auto pt-4">
        <p className="mb-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight">{free ? "Free" : formatInr(offer.priceInr)}</span>
          {showCompare && <span className="text-sm text-muted-foreground line-through">{formatInr(offer.compareAtPriceInr)}</span>}
        </p>
        <span className="flex h-11 w-full items-center justify-center rounded-lg bg-primary text-[15px] font-semibold text-white transition group-hover:bg-brand-700">
          {free ? "Get access" : "Buy now"}
        </span>
      </div>
    </Link>
  );
}

// The same offer as one line of a list: picture on the left, name and price, and the button on the right.
function OfferListItem({ slug, offer }) {
  const free = offer.type === "FREE";
  const showCompare = !free && offer.compareAtPriceInr != null && offer.compareAtPriceInr > offer.priceInr;
  const action = free ? "Get access" : "Buy now";
  return (
    <Link
      href={`/c/${slug}/${offer.slug}`}
      className="group flex w-full items-center gap-3 rounded-lg bg-background p-2.5 shadow-[0_1px_2px_rgba(30,41,82,0.04),0_2px_8px_rgba(30,41,82,0.04)] transition sm:gap-5 sm:rounded-2xl sm:border sm:border-border sm:p-4 sm:shadow-none sm:hover:border-slate-300"
    >
      <div className="aspect-video w-[120px] shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-brand-50 to-brand-100 sm:w-56 sm:rounded-xl">
        {offer.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={offer.coverUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-brand-600/60">
            <BookOpen className="h-6 w-6 sm:h-8 sm:w-8" aria-hidden />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="line-clamp-2 break-words text-[15.5px] font-semibold leading-snug tracking-tight sm:text-base">{offer.title}</h3>
        <p className="mt-1.5 flex items-baseline gap-2">
          <span className="text-[17px] font-bold tracking-tight sm:text-xl">{free ? "Free" : formatInr(offer.priceInr)}</span>
          {showCompare && <span className="text-sm text-muted-foreground line-through">{formatInr(offer.compareAtPriceInr)}</span>}
        </p>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-slate-400 sm:hidden" aria-hidden />
      <span className="hidden h-11 shrink-0 items-center justify-center rounded-lg bg-primary px-7 text-[15px] font-semibold text-white transition group-hover:bg-brand-700 sm:flex">
        {action}
      </span>
    </Link>
  );
}

export function StorefrontView({ creator, sections, viewer }) {
  const links = readSocialLinks(creator.socialLinks);
  return (
    <>
    {viewer.isOwner && (
      <div role="status" className="border-b border-border bg-slate-50 px-4 py-2.5 text-center text-sm text-slate-700">
        This is how visitors see your storefront.{" "}
        <Link href="/dashboard/storefront/edit" className="inline-flex items-center gap-1 font-semibold text-brand-700 underline">
          <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit storefront
        </Link>
      </div>
    )}

    <main className="mx-auto w-full max-w-5xl px-4 pb-20 sm:px-6">
      {/* Banner */}
      <div className="relative mt-4 h-40 w-full overflow-hidden rounded-xl bg-gradient-to-br from-brand-600 via-brand-500 to-amber-400 sm:h-56 lg:h-64">
        {creator.coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={creator.coverUrl} alt="" className="h-full w-full object-cover" />
        )}
      </div>

      {/* Who */}
      <section aria-label="About the creator" className="relative px-1 sm:px-4">
        <div className="-mt-12 flex flex-wrap items-end justify-between gap-4 sm:-mt-14">
          <Avatar className="size-24 border-4 border-background bg-background sm:size-28">
            {creator.avatarUrl && <AvatarImage src={creator.avatarUrl} alt={creator.displayName} />}
            <AvatarFallback className="bg-brand-100 text-3xl font-semibold text-brand-700">{initials(creator.displayName)}</AvatarFallback>
          </Avatar>
          <div className="flex items-center gap-2 pb-1">
            {links.map(({ key, label, url }) => {
              const Icon = SOCIAL_ICONS[key];
              return (
                <a
                  key={key}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  aria-label={label}
                  title={label}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-border transition hover:bg-muted"
                >
                  <Icon />
                </a>
              );
            })}
            <ShareButton title={creator.displayName} path={`/c/${creator.slug}`} />
          </div>
        </div>

        <h1 className="mt-4 break-words text-3xl font-bold tracking-tight sm:text-4xl">{creator.displayName}</h1>
        {creator.tagline && <p className="mt-2 max-w-2xl text-lg text-slate-600">{creator.tagline}</p>}
        {creator.bio && (
          <p className="mt-5 max-w-2xl whitespace-pre-line break-words text-[15px] leading-relaxed text-muted-foreground">{creator.bio}</p>
        )}
      </section>

      {/* Offers: the rows the creator arranged (a row with every offer, and any named groups) */}
      {sections.length === 0 ? (
        <section aria-labelledby="offers-heading" className="mt-10 border-t border-border pt-8 sm:mx-4">
          <h2 id="offers-heading" className="text-[22px] font-semibold tracking-tight">
            Offers
          </h2>
          <div className="mt-8 flex flex-col items-center rounded-xl border border-dashed border-border px-6 py-16 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <BookOpen className="h-5 w-5" aria-hidden />
            </span>
            <p className="mt-4 text-lg font-semibold">Nothing on sale yet</p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {viewer.isOwner
                ? "Publish an offer and it will show up here."
                : `${creator.displayName} has not published anything yet. Check back soon.`}
            </p>
            {viewer.isOwner && (
              <Link href="/dashboard/offers" className="mt-5 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
                Go to offers
              </Link>
            )}
          </div>
        </section>
      ) : (
        sections.map((section, index) => (
          <section
            key={section.id}
            aria-labelledby={`section-${section.id}`}
            className={index === 0 ? "mt-10 border-t border-border pt-8 sm:mx-4" : "mt-10 sm:mx-4"}
          >
            <h2 id={`section-${section.id}`} className="text-[22px] font-semibold tracking-tight">
              {section.title}
            </h2>
            <div className="mt-6">
              {section.layout === "LIST" ? (
                <ul className="grid gap-3">
                  {section.offers.map((offer) => (
                    <li key={offer.id} className="flex">
                      <OfferListItem slug={creator.slug} offer={offer} />
                    </li>
                  ))}
                </ul>
              ) : (
                <OffersScroller>
                  {section.offers.map((offer) => (
                    <li key={offer.id} className="flex w-[min(84vw,24rem)] shrink-0 snap-start">
                      <OfferCard slug={creator.slug} offer={offer} />
                    </li>
                  ))}
                </OffersScroller>
              )}
            </div>
          </section>
        ))
      )}
    </main>
    </>
  );
}
