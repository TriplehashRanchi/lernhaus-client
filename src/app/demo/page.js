import { Suspense } from "react";
import { connection } from "next/server";
import { demoCreator } from "@/lib/demo/accounts";
import { DemoButtons } from "./demo-buttons";
import { FullPageSpinner } from "@/components/ui/spinner";

export const metadata = { title: { absolute: "AcademyPilot demo" }, robots: { index: false } };

async function DemoContent() {
  await connection();
  const ready = (await demoCreator()) !== null;
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col items-center justify-center px-4 py-12 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">AcademyPilot demo</h1>
      {ready ? (
        <>
          <p className="mt-3 text-muted-foreground">A shared demo school. Anything you change is reset every night.</p>
          <DemoButtons />
        </>
      ) : (
        <p className="mt-3 text-muted-foreground">The demo is being set up. Please try again in a minute.</p>
      )}
    </main>
  );
}

export default function DemoPage() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <DemoContent />
    </Suspense>
  );
}
