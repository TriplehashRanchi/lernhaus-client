import Link from "next/link";
import { PublicFrame } from "@/components/public/frame";

export default function NotFound() {
  return (
    <PublicFrame>
      <main className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-600">404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">This page could not be found</h1>
        <p className="mt-3 text-muted-foreground">The link may be wrong, or the creator may have taken this page down.</p>
        <Link href="/" className="mt-8 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
          Go to the home page
        </Link>
      </main>
    </PublicFrame>
  );
}
