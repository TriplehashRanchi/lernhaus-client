import { Suspense } from "react";
import { connection } from "next/server";
import { demoCreator } from "@/lib/demo/accounts";
import { notFound } from "next/navigation";
import { isAcademy, site } from "@/lib/site";
import { LogoMark } from "@/components/logo-mark";
import { CenteredCardSkeleton } from "@/components/ui/page-skeletons";
import { DemoButtons } from "./demo-buttons";

export const metadata = { title: { absolute: "AcademyPilot demo" }, robots: { index: false } };

// A faint white grid over the brand colour, behind the card.
const grid = {
  backgroundImage:
    "linear-gradient(to right, rgb(255 255 255 / 0.11) 1px, transparent 1px), linear-gradient(to bottom, rgb(255 255 255 / 0.11) 1px, transparent 1px)",
  backgroundSize: "52px 52px",
};

async function DemoContent() {
  await connection();
  const ready = (await demoCreator()) !== null;
  return (
    <main style={grid} className="flex min-h-screen flex-col items-center justify-center bg-primary px-4 py-12">
      <div className="relative w-full max-w-[30rem]">
        {/* The lighter edge peeking out at the bottom right. */}
        <div aria-hidden className="absolute inset-0 translate-x-2 translate-y-2 rounded-3xl bg-white/45" />
        <section className="relative rounded-3xl bg-white px-6 py-10 shadow-xl sm:px-11 sm:py-16">
          <LogoMark className="h-14 w-14" />
          <h1 className="mt-8 text-balance text-[2.1rem] font-semibold leading-tight tracking-tight text-slate-800">Explore the academypilot demo school</h1>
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
  // The shared demo school belongs to the marketplace only.
  if (isAcademy()) notFound();
  return (
    <Suspense fallback={<CenteredCardSkeleton />}>
      <DemoContent />
    </Suspense>
  );
}
