import Link from "next/link";
import { requireModule } from "@/lib/auth";
import { siteUrl } from "@/lib/site-url";
import { StoreIcon } from "@/components/dashboard/store-icon";
import { StorefrontLink } from "@/components/storefront/storefront-link";

export const metadata = { title: "Storefront" };

export default async function StorefrontPage() {
  const { creator } = await requireModule("storefront", "/dashboard/storefront");
  const link = `${siteUrl()}/c/${creator.slug}`;
  return (
    <div className="w-full">
      <section aria-labelledby="storefront-title" className="rounded-2xl border border-border bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 id="storefront-title" className="text-2xl font-semibold tracking-tight">
            Storefront
          </h1>
          <Link
            href="/dashboard/storefront/edit"
            className="inline-flex h-10 items-center rounded-lg bg-muted px-5 text-sm font-semibold transition hover:bg-slate-100"
          >
            Edit storefront
          </Link>
        </div>

        <div className="mt-5 overflow-hidden rounded-xl border border-border">
          <div className="flex items-center gap-4 p-4 sm:p-5">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-muted text-slate-700">
              <StoreIcon className="h-7 w-7" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xl font-semibold tracking-tight">Your storefront is now active</p>
              <p className="mt-0.5 text-sm text-muted-foreground"><span className="hidden md:inline">Your storefront link is given below.</span><span className="md:hidden">Copy your link and share it.</span></p>
            </div>
          </div>

          <div className="border-t border-border px-4 py-6 sm:px-5 sm:py-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-10">
              <p className="shrink-0 text-lg font-medium lg:w-48 lg:text-center">Share storefront link</p>
              <StorefrontLink link={link} />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
