import { formatInr } from "@/lib/money";

// Phone-shaped preview of the buyer page. It only needs plain values, so it is shared by
// the editor (live values) and, later, by the public page.
export function OfferPreview({ creatorName, title, coverUrl, descriptionHtml, type, priceInr, compareAtPriceInr }) {
  const free = type === "FREE";
  const showCompare = !free && compareAtPriceInr != null && compareAtPriceInr > priceInr;
  return (
    <div className="mx-auto w-full max-w-[340px]">
      <div className="rounded-[2.5rem] border-[10px] border-slate-900 bg-slate-900 shadow-xl">
        <div className="relative flex h-[640px] flex-col overflow-hidden rounded-[1.9rem] bg-background">
          <div aria-hidden className="mx-auto mt-2 h-5 w-24 shrink-0 rounded-full bg-slate-900" />
          <div className="flex-1 overflow-y-auto px-4 pb-4 pt-3">
            <h3 className="break-words text-lg font-semibold leading-snug">
              {title || <span className="text-muted-foreground">Your offer title</span>}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              By <span className="font-medium text-foreground">{creatorName}</span>
            </p>
            <p className="mt-2 flex items-baseline gap-2">
              {showCompare && (
                <span className="text-sm text-muted-foreground line-through">{formatInr(compareAtPriceInr)}</span>
              )}
              <span className="text-2xl font-semibold">{free ? "Free" : formatInr(priceInr)}</span>
            </p>
            <div className="mt-3 aspect-video w-full overflow-hidden rounded-lg bg-muted">
              {coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={coverUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  Cover image
                </div>
              )}
            </div>
            {descriptionHtml ? (
              <div
                className="rich-text mt-4 break-words text-sm"
                // Editor output (schema-constrained) or server-sanitised HTML.
                dangerouslySetInnerHTML={{ __html: descriptionHtml }}
              />
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">Your description will appear here.</p>
            )}
          </div>
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-background px-4 py-3">
            <span className="text-lg font-semibold">{free ? "Free" : formatInr(priceInr)}</span>
            <span className="rounded-lg bg-highlight px-5 py-2 text-sm font-semibold text-slate-900">
              {free ? "Get access" : "Buy now"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
