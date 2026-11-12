import { Suspense } from "react";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Dashboard" };

async function Content() {
  const user = await requireUser("/dashboard");
  return (
    <>
      <p>Signed in as {user.email} ({user.role})</p>
      <form action="/auth/signout" method="post">
        <button type="submit">Sign out</button>
      </form>
    </>
  );
}

export default function Dashboard() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Dashboard</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Content />
      </Suspense>
    </main>
  );
}
