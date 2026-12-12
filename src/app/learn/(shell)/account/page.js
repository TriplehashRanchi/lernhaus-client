import { Suspense } from "react";
import { Handshake, LogOut, Receipt, UserCircle } from "lucide-react";
import { db } from "@/lib/db";
import { requireLearner } from "@/lib/auth";
import { isAffiliate } from "@/lib/affiliates";
import { AccountLink } from "@/components/account/account-cards";
import { DeleteAccountLink } from "@/components/account/delete-account-button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Loading from "./loading";

export const metadata = { title: "My account" };

function initials(name) {
  return (name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

// A student's My account, laid out like the coach's Settings: "Hello" with the photo, a card for each part, and Logout.
async function Account() {
  const user = await requireLearner("/learn/account");
  const [affiliate, purchases] = await Promise.all([
    isAffiliate(user.id),
    db.order.count({ where: { userId: user.id, status: { in: ["PAID", "REFUNDED"] } } }),
  ]);
  const shownName = user.name?.trim() || user.email;
  const firstName = (user.name?.trim() || "there").split(/\s+/)[0];

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="sr-only">My account</h1>

      <section aria-label="You" className="flex w-full max-w-md items-center justify-between gap-4 rounded-2xl border border-border bg-background px-5 sm:px-8 py-7">
        <p className="min-w-0 text-4xl font-semibold leading-tight tracking-tight">
          Hello,
          <span className="block truncate">{firstName}</span>
        </p>
        <Avatar className="size-24 shrink-0">
          {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt="" />}
          <AvatarFallback className="bg-brand-100 text-3xl font-semibold text-brand-700">{initials(shownName)}</AvatarFallback>
        </Avatar>
      </section>

      <div className="mt-8 sm:mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <AccountLink href="/learn/account/profile" icon={UserCircle} title="Personal information" description="Update your name, phone number and photo" />
        <AccountLink
          href="/learn/account/purchases"
          icon={Receipt}
          title="Purchase history"
          description="Everything you bought, with the payment and order IDs"
          badge={purchases ? `${purchases} ${purchases === 1 ? "purchase" : "purchases"}` : "No purchases yet"}
        />
        {affiliate && <AccountLink href="/learn/affiliate" icon={Handshake} title="Affiliate" description="Your affiliate links, sales and earnings" />}
      </div>

      <form action="/auth/signout" method="post" className="mt-8 sm:mt-12 flex justify-center">
        <button
          type="submit"
          className="flex h-14 w-full max-w-md items-center justify-center gap-2 rounded-xl bg-red-50 text-lg font-semibold text-red-600 transition hover:bg-red-100"
        >
          <LogOut className="h-5 w-5" aria-hidden /> Logout
        </button>
      </form>
      <div className="mt-3 flex justify-center">
        <DeleteAccountLink />
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Account />
    </Suspense>
  );
}
