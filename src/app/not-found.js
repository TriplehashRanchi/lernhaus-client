import Link from "next/link";

export const metadata = { title: "Page not found" };

// Shown for any address that does not exist (and for pages a person is not allowed to open).
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand-600">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">This page could not be found</h1>
      <p className="mt-3 text-muted-foreground">The link may be wrong, or the page may have been removed.</p>
      <Link href="/" className="mt-8 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
        Go to the home page
      </Link>
    </main>
  );
}
