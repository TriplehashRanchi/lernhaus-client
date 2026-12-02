import { BookOpen } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { SOCIAL_ICONS } from "@/components/public/social-icons";
import { formatInr } from "@/lib/money";

function initials(name) {
  return (name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

// Phone-shaped preview of the storefront. It only needs plain values, so the editor can feed it what is typed.
// `sections` are the rows to show, each { id, title, offers }.
export function StorefrontPreview({ displayName, avatarUrl, coverUrl, tagline, bio, linkKeys, sections }) {
  return (
    <div className="mx-auto w-full max-w-[340px]">
      <div className="rounded-[2.5rem] border-[10px] border-slate-900 bg-slate-900 shadow-xl">
        <div className="relative flex h-[640px] flex-col overflow-hidden rounded-[1.9rem] bg-background">
          <div aria-hidden className="mx-auto mt-2 h-5 w-24 shrink-0 rounded-full bg-slate-900" />
          <div className="flex-1 overflow-y-auto pb-5">
            <div className="mx-3 mt-3 h-24 overflow-hidden rounded-lg bg-gradient-to-br from-brand-600 via-brand-500 to-amber-400">
              {coverUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={coverUrl} alt="" className="h-full w-full object-cover" />
              )}
            </div>

            <div className="px-4">
              <div className="-mt-8 flex items-end justify-between gap-2">
                <Avatar className="size-16 border-4 border-background bg-background">
                  {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
                  <AvatarFallback className="bg-brand-100 text-lg font-semibold text-brand-700">{initials(displayName)}</AvatarFallback>
                </Avatar>
                <div className="flex items-center gap-1.5 pb-1">
                  {linkKeys.map((key) => {
                    const Icon = SOCIAL_ICONS[key];
                    return (
                      <span key={key} className="flex h-7 w-7 items-center justify-center rounded-md border border-border">
                        <Icon size={16} />
                      </span>
                    );
                  })}
                </div>
              </div>
              <h3 className="mt-2 break-words text-lg font-bold leading-snug">{displayName}</h3>
              {tagline.trim() ? (
                <p className="mt-0.5 break-words text-xs text-slate-600">{tagline}</p>
              ) : (
                <p className="mt-0.5 text-xs text-muted-foreground">Your tagline</p>
              )}
              {bio && <p className="mt-2 line-clamp-3 whitespace-pre-line break-words text-xs text-muted-foreground">{bio}</p>}

            </div>

            {sections.length === 0 ? (
              <div className="px-4">
                <div className="mt-5 border-t border-border pt-4">
                  <p className="text-base font-semibold tracking-tight">Offers</p>
                </div>
                <p className="mt-3 rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                  No offers shown yet
                </p>
              </div>
            ) : (
              sections.map((section, index) => (
                <div key={section.id}>
                  <div className="px-4">
                    <div className={index === 0 ? "mt-5 border-t border-border pt-4" : "mt-5"}>
                      <p className="break-words text-base font-semibold tracking-tight">{section.title}</p>
                    </div>
                  </div>
                  {section.layout === "LIST" ? (
                    <ul className="mt-3 space-y-2 px-4">
                      {section.offers.map((offer) => {
                        const free = offer.type === "FREE";
                        const showCompare = !free && offer.compareAtPriceInr != null && offer.compareAtPriceInr > offer.priceInr;
                        return (
                          <li key={offer.id} className="flex items-center gap-2.5 rounded-xl border border-border p-2">
                            <div className="flex aspect-video w-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-gradient-to-br from-brand-50 to-brand-100 text-brand-600/60">
                              {offer.coverUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={offer.coverUrl} alt="" className="h-full w-full object-cover" />
                              ) : (
                                <BookOpen className="h-4 w-4" aria-hidden />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="line-clamp-2 break-words text-xs font-semibold leading-snug">{offer.title}</p>
                              <p className="mt-1 flex items-baseline gap-1">
                                <span className="text-sm font-bold">{free ? "Free" : formatInr(offer.priceInr)}</span>
                                {showCompare && <span className="text-[10px] text-muted-foreground line-through">{formatInr(offer.compareAtPriceInr)}</span>}
                              </p>
                              <span className="mt-1.5 flex h-7 w-full items-center justify-center rounded-md bg-brand-600 text-[11px] font-semibold text-white">
                                {free ? "Get access" : "Buy now"}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                      /* One row that scrolls sideways, like the real page. */
                      <ul className="mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        {section.offers.map((offer) => {
                          const free = offer.type === "FREE";
                          const showCompare = !free && offer.compareAtPriceInr != null && offer.compareAtPriceInr > offer.priceInr;
                          return (
                            <li key={offer.id} className="flex w-[78%] shrink-0 snap-start flex-col rounded-xl border border-border p-3">
                              <div className="flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-brand-50 to-brand-100 text-brand-600/60">
                                {offer.coverUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={offer.coverUrl} alt="" className="h-full w-full object-cover" />
                                ) : (
                                  <BookOpen className="h-6 w-6" aria-hidden />
                                )}
                              </div>
                              <p className="mt-2.5 line-clamp-2 break-words text-[13px] font-semibold leading-snug">{offer.title}</p>
                              <p className="mt-2 flex items-baseline gap-1.5">
                                <span className="text-base font-bold tracking-tight">{free ? "Free" : formatInr(offer.priceInr)}</span>
                                {showCompare && <span className="text-[11px] text-muted-foreground line-through">{formatInr(offer.compareAtPriceInr)}</span>}
                              </p>
                              <span className="mt-2 flex h-8 w-full items-center justify-center rounded-md bg-brand-600 text-xs font-semibold text-white">
                                {free ? "Get access" : "Buy now"}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
