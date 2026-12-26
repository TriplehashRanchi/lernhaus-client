import Link from "next/link";
import { TextLogo } from "@/components/logo";
import { site } from "@/lib/site";

export function MarketingFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div>
          <TextLogo className="h-9" />
          <p className="mt-1 text-sm text-muted-foreground">{site.tagline}</p>
        </div>
        <nav aria-label="Legal" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <Link href="/terms" className="hover:text-foreground">Terms of Service</Link>
          <Link href="/privacy" className="hover:text-foreground">Privacy Policy</Link>
          <Link href="/refund" className="hover:text-foreground">Refund Policy</Link>
          {site.legal && <Link href="/contact" className="hover:text-foreground">Contact</Link>}
        </nav>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">
        © {site.name}. All rights reserved.
      </div>
    </footer>
  );
}
