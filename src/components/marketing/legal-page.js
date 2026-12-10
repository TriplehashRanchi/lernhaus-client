import { MarketingHeader } from "./header";
import { MarketingFooter } from "./footer";
import { PublicFrame } from "@/components/public/frame";
import { markdownToBlocks } from "@/lib/simple-markdown";
import { isAcademy, site } from "@/lib/site";

// Terms, Privacy and Refund pages. The text comes from the customer folder (customers/<id>/brand.js
// "policies"); a deployment without it shows a placeholder. Real text must be reviewed before launch.
// An academy uses its own plain frame: the marketing header is about selling courses on the platform.
export function LegalPage({ title, policy }) {
  const blocks = markdownToBlocks(site.policies?.[policy]);
  const body = (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      {blocks.length === 0 ? (
        <p className="mt-4 text-muted-foreground">This page is a placeholder. The final text will be added and reviewed before launch.</p>
      ) : (
        <div className="mt-6 space-y-4 leading-relaxed text-slate-700">
          {blocks.map((b, i) => {
            if (b.type === "h2") return <h2 key={i} className="pt-4 text-xl font-semibold text-slate-900">{b.text}</h2>;
            if (b.type === "h3") return <h3 key={i} className="pt-2 text-lg font-semibold text-slate-900">{b.text}</h3>;
            if (b.type === "ul") {
              return (
                <ul key={i} className="list-disc space-y-1.5 pl-6">
                  {b.items.map((item, j) => <li key={j}>{item}</li>)}
                </ul>
              );
            }
            return <p key={i}>{b.text}</p>;
          })}
        </div>
      )}
    </main>
  );
  if (isAcademy()) return <PublicFrame>{body}</PublicFrame>;
  return (
    <>
      <MarketingHeader />
      {body}
      <MarketingFooter />
    </>
  );
}
