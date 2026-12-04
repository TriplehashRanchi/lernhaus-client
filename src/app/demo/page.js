import { Suspense } from "react";
import { connection } from "next/server";
import { demoCreator } from "@/lib/demo/accounts";
import { site } from "@/lib/site";
import { Logo } from "@/components/logo";
import { CenteredCardSkeleton } from "@/components/ui/page-skeletons";
import { DemoButtons } from "./demo-buttons";

export const metadata = { title: { absolute: "AcademyPilot demo" }, robots: { index: false } };

// A faint white grid over the brand colour, behind the card.
const grid = {
  backgroundImage:
    "linear-gradient(to right, rgb(255 255 255 / 0.07) 1px, transparent 1px), linear-gradient(to bottom, rgb(255 255 255 / 0.07) 1px, transparent 1px)",
  backgroundSize: "70px 70px",
};

async function DemoContent() {
  await connection();
  const ready = (await demoCreator()) !== null;
  return (
    <main style={grid} className="flex min-h-screen flex-col items-center justify-center bg-brand-600 px-4 py-12">
      <div className="relative w-full max-w-[38rem]">
        {/* The lighter edge peeking out at the bottom right. */}
        <div aria-hidden className="absolute inset-0 translate-x-2 translate-y-2 rounded-3xl bg-white/45" />
        <section className="relative rounded-3xl bg-white px-6 py-10 shadow-xl sm:px-14 sm:py-14">
          <Logo className="text-3xl" />
          <h1 className="mt-8 text-3xl font-semibold leading-tight tracking-tight text-slate-800 sm:text-4xl">AcademyPilot demo</h1>
          {ready ? (
            <>
              <p className="mt-3 text-base text-slate-700 sm:text-lg">A shared demo school. Anything you change is reset every night.</p>
              <DemoButtons />
            </>
          ) : (
            <p className="mt-3 text-base text-slate-700 sm:text-lg">The demo is being set up. Please try again in a minute.</p>
          )}
        </section>
      </div>
      <p className="mt-16 text-center text-sm text-white/90">
        {site.name} {new Date().getFullYear()}. All rights reserved.
      </p>
    </main>
  );
}

export default function DemoPage() {
  return (
    <Suspense fallback={<CenteredCardSkeleton />}>
      <DemoContent />
    </Suspense>
  );
}
