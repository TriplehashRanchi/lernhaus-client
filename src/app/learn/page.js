import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "My courses" };

async function Content() {
  await connection(); // session checks use the current time: render at request time
  const user = await requireUser("/learn");
  return <p>Signed in as {user.email}. No courses yet.</p>;
}

export default function Learn() {
  return (
    <main style={{ padding: 24 }}>
      <h1>My courses</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Content />
      </Suspense>
    </main>
  );
}
