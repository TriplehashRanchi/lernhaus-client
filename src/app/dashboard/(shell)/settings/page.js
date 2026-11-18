import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { ProfileForm } from "@/components/settings/profile-form";
import { PayoutForm } from "@/components/settings/payout-form";

export const metadata = { title: "Settings" };

function Section({ title, description, children }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-background">
      <div className="border-b border-border px-6 py-5">
        <h2 className="text-xl font-semibold">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export default async function SettingsPage() {
  const { user, creator } = await requireCreator("/dashboard/settings");

  const [account, openPayouts] = await Promise.all([
    db.payoutAccount.findUnique({ where: { creatorId: creator.id } }),
    db.payout.count({ where: { creatorId: creator.id, status: "REQUESTED" } }),
  ]);

  // Only plain values go to the client. The encrypted secrets never leave the server.
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>

      <Section title="Profile" description="How you appear on your public page.">
        <ProfileForm displayName={creator.displayName} slug={creator.slug} bio={creator.bio} avatarUrl={creator.avatarUrl} />
      </Section>

      <Section title="Payout details" description="Where we send the money you earn from your sales.">
        <PayoutForm
          account={
            account && {
              legalName: account.legalName,
              panLast4: account.panLast4,
              accountLast4: account.accountLast4,
              ifsc: account.ifsc,
              upiId: account.upiId,
              status: account.status,
              statusNote: account.statusNote,
            }
          }
          locked={openPayouts > 0}
        />
      </Section>

      <Section title="Account" description="Your sign-in details.">
        <dl className="grid gap-3 p-6 text-sm sm:grid-cols-[140px_1fr]">
          <dt className="text-muted-foreground">Email</dt>
          <dd>{user.email}</dd>
          <dt className="text-muted-foreground">Phone</dt>
          <dd>{user.phone ?? "Not added"}</dd>
        </dl>
      </Section>
    </div>
  );
}
