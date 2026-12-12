import { Suspense } from "react";
import { BarChart3, GraduationCap, LogOut, MessagesSquare, ShieldAlert, Trophy } from "lucide-react";
import { requireLearner } from "@/lib/auth";
import { deleteBlocker } from "@/lib/account";
import { ContinueDeletion } from "@/components/account/delete-account-button";
import { DeleteHeading } from "@/components/account/delete-heading";
import Loading from "./loading";

export const metadata = { title: "Delete account" };

const LOST = [
  { icon: GraduationCap, text: "Access to every course you bought. Getting it back means buying again." },
  { icon: BarChart3, text: "Your progress, quiz results and certificates" },
  { icon: Trophy, text: "Your points and badges" },
  { icon: MessagesSquare, text: "Your comments, questions and messages, including your chats with coaches" },
];

// What deleting the account means, then a button to go on (or why this account can't be deleted here).
async function DeleteAccount() {
  const user = await requireLearner("/learn/account/delete");
  const blocker = await deleteBlocker(user);
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
      <div>
        <section className="rounded-2xl bg-red-50 p-5 sm:p-7">
          <h2 className="text-xl font-semibold text-red-600">Delete account</h2>
          <p className="mt-3 text-lg font-medium text-red-600">This is permanent.</p>
          <p className="mt-1 text-[15px] leading-relaxed text-red-600/90">Your account is deleted straight away and can&apos;t be brought back. You will lose, for good:</p>
          <ul className="mt-5 space-y-3">
            {LOST.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-[15px] leading-snug text-slate-800">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-red-600">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="pt-1">{text}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-[13px] leading-relaxed text-slate-600">Your payment records stay with the schools you bought from, as they need them for their accounts.</p>
        </section>

        {blocker ? (
          <p role="alert" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[15px] text-amber-900">
            {blocker}
          </p>
        ) : (
          <div className="mt-6">
            <ContinueDeletion />
          </div>
        )}
      </div>

      <aside className="rounded-2xl border border-border bg-background p-5 sm:p-7">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <ShieldAlert className="h-5 w-5" aria-hidden />
        </span>
        <h2 className="mt-5 text-xl font-semibold tracking-tight">Just want a break?</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
          You don&apos;t need to delete anything. Log out instead, and your courses, progress and certificates will be waiting when you sign in again.
        </p>
        <form action="/auth/signout" method="post" className="mt-5">
          <button type="submit" className="inline-flex cursor-pointer items-center gap-2 text-[15px] font-semibold text-slate-900 hover:text-brand-700">
            <LogOut className="h-4 w-4" aria-hidden /> Log out instead
          </button>
        </form>
      </aside>
    </div>
  );
}

export default function DeleteAccountPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 sm:space-y-8">
      <DeleteHeading />
      <Suspense fallback={<Loading bare />}>
        <DeleteAccount />
      </Suspense>
    </div>
  );
}
