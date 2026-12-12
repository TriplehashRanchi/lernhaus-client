import Image from "next/image";
import Link from "next/link";
import { LogoMark } from "@/components/logo-mark";
import { isAcademy, site } from "@/lib/site";

const FRAME = "relative ml-10 mt-12 min-h-80 flex-1 overflow-hidden rounded-tl-[1.25rem] border-l-8 border-t-8 border-slate-900 xl:ml-32";

// The login and sign-up screens: the form on the left; on the right (wide screens) a line about the product over a
// picture of the dashboard, on a squared cream background. On a phone the picture gives way to a coloured header with
// the logo and name, and the form sits on a rounded sheet below it, like the mobile app's sign-in.
export default function AuthShell({ children, footer = true }) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <div className="flex flex-col items-center gap-4 bg-linear-to-br from-brand-500 to-brand-700 px-5 pb-16 pt-12 lg:hidden">
        <Link href="/" aria-label="Home" className="flex h-20 w-20 items-center justify-center rounded-[1.4rem] bg-white p-1.5">
          <LogoMark className="h-full w-full rounded-2xl" />
        </Link>
        <p className="text-2xl font-extrabold tracking-wide text-white">{site.name}</p>
      </div>

      <main className="relative -mt-8 flex w-full flex-1 shrink-0 flex-col rounded-t-[2rem] bg-background px-7 py-8 sm:px-12 lg:mt-0 lg:w-[30rem] lg:flex-none lg:rounded-none lg:px-12">
        <div className="mx-auto flex w-full max-w-[29.5rem] flex-1 flex-col justify-center py-6">{children}</div>
        {footer && (
          <footer className="mx-auto w-full max-w-[29.5rem] text-[13px] text-muted-foreground">
            <p>
              {site.name} 2026. All rights reserved.
            </p>
            <p className="mt-3 flex flex-wrap gap-x-7 gap-y-1">
              <Link href="/terms" className="hover:text-foreground">Terms of Service</Link>
              <Link href="/privacy" className="hover:text-foreground">Privacy Policy</Link>
              <Link href="/refund" className="hover:text-foreground">Refund Policy</Link>
              {site.legal && <Link href="/contact" className="hover:text-foreground">Contact Us</Link>}
            </p>
          </footer>
        )}
      </main>

      <aside className="auth-grid relative hidden min-w-0 flex-1 flex-col overflow-hidden lg:flex">
        <div className="px-10 pt-24 xl:px-32">
          <h2 className="max-w-3xl text-2xl leading-snug xl:text-[1.7rem]">
            {isAcademy() ? (
              <span className="font-semibold">{site.tagline}</span>
            ) : (
              <>
                <span className="font-semibold">Run your whole teaching business from one place.</span> Courses, community, chat and a storefront of your own, with payments in rupees.
              </>
            )}
          </h2>
          <div className="mt-10 flex items-center gap-4">
            <LogoMark className="h-14 w-14 shrink-0" />
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide">{site.name}</p>
              {!isAcademy() && <p className="text-[15px] text-muted-foreground">Made for creators, coaches and educators</p>}
            </div>
          </div>
        </div>

        {/* A picture in a dark frame that runs off the bottom and right: our dashboard on the marketplace. An
            academy's students never see our product: they get the customer's own picture, or, until one is
            given, their logo on their brand colour. */}
        <div aria-hidden className={`${FRAME} ${isAcademy() && !site.assets.loginImage ? "flex items-center justify-center bg-brand-50" : "bg-surface"}`}>
          {!isAcademy() ? (
            <Image src="/auth/dashboard-overview.png" alt="" width={1897} height={902} sizes="1100px" priority className="absolute left-0 top-0 w-full min-w-[56rem] max-w-none rounded-tl-xl" />
          ) : site.assets.loginImage ? (
            <Image src={site.assets.loginImage.file} alt="" width={site.assets.loginImage.width} height={site.assets.loginImage.height} sizes="1100px" priority className="absolute inset-0 h-full w-full rounded-tl-xl object-cover object-left-top" />
          ) : (
            <LogoMark className="h-56 w-56" />
          )}
        </div>
      </aside>
    </div>
  );
}
