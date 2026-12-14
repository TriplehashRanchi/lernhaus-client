import Link from "next/link";
import { Logo } from "@/components/logo";
import { site } from "@/lib/site";

// Brand bar and legal footer for the simple public pages (storefront, not-found).
// The offer and confirmation pages draw their own full-width layouts.
export function PublicFrame({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex min-h-14 max-w-6xl items-center px-4 py-1 sm:px-6">
          <Link href="/">
            <Logo className="text-2xl" />
          </Link>
        </div>
      </header>
      <div className="flex-1">{children}</div>
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <p>© {site.name}. All rights reserved.</p>
          <nav aria-label="Legal" className="flex gap-5">
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/refund" className="hover:text-foreground">Refunds</Link>
            {site.legal && <Link href="/contact" className="hover:text-foreground">Contact</Link>}
          </nav>
        </div>
      </footer>
    </div>
  );
}
