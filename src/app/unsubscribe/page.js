import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { optOut, validUnsubscribe } from "@/lib/automations";
import { Button } from "@/components/ui/button";
import { CenteredCardSkeleton } from "@/components/ui/page-skeletons";

export const metadata = { title: "Stop emails", robots: { index: false } };

// Stopping happens only when the button is pressed: some mail programs open links on their own.
async function stop(formData) {
  "use server";
  const res = await optOut(String(formData.get("c") ?? ""), String(formData.get("e") ?? ""), String(formData.get("t") ?? ""));
  redirect(res.ok ? "/unsubscribe?done=1" : "/unsubscribe");
}

function Panel({ title, children }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-background p-8 text-center">
        <h1 className="text-xl font-semibold">{title}</h1>
        {children}
      </div>
    </main>
  );
}

async function Unsubscribe({ searchParams }) {
  await connection();
  const { c, e, t, done } = await searchParams;

  if (done) {
    return (
      <Panel title="You will not get these emails any more">
        <p className="mt-2 text-muted-foreground">Receipts and sign-in codes will still reach you.</p>
      </Panel>
    );
  }
  if (!validUnsubscribe(c, e, t)) {
    return (
      <Panel title="This link is not valid">
        <p className="mt-2 text-muted-foreground">Use the link at the bottom of the email you received. Links in test emails do not work.</p>
      </Panel>
    );
  }
  const creator = await db.creator.findUnique({ where: { id: String(c) }, select: { displayName: true } });
  return (
    <Panel title="Stop these emails?">
      <p className="mt-2 text-muted-foreground">
        {String(e)} will no longer get reminder and course emails from {creator?.displayName ?? "this creator"}. Receipts and sign-in codes will still reach you.
      </p>
      <form action={stop} className="mt-6">
        <input type="hidden" name="c" value={String(c)} />
        <input type="hidden" name="e" value={String(e)} />
        <input type="hidden" name="t" value={String(t)} />
        <Button type="submit" className="h-11 px-6">
          Stop emails
        </Button>
      </form>
    </Panel>
  );
}

export default function UnsubscribePage({ searchParams }) {
  return (
    <Suspense fallback={<CenteredCardSkeleton />}>
      <Unsubscribe searchParams={searchParams} />
    </Suspense>
  );
}
