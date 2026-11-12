import { MarketingHeader } from "./header";
import { MarketingFooter } from "./footer";

// Placeholder for legal pages. Real text must be reviewed by a lawyer or CA before launch.
export function LegalPage({ title }) {
  return (
    <>
      <MarketingHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-4 text-muted-foreground">
          This page is a placeholder. The final text will be added and reviewed
          before launch.
        </p>
      </main>
      <MarketingFooter />
    </>
  );
}
