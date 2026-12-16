import { requireOwner } from "@/lib/auth";
import { MODULES, listMembers } from "@/lib/team";
import { SettingsHeader } from "@/components/settings/settings-shell";
import { TeamManager } from "@/components/settings/team-manager";

export const metadata = { title: "Team" };

// Settings → Team (owner only): add people by email, choose what each can use, remove them.
export default async function TeamSettingsPage() {
  const { creator } = await requireOwner("/dashboard/settings/team");
  const rows = await listMembers(creator.id);
  const members = rows.map((m) => ({ id: m.id, email: m.email, name: m.user?.name || m.name || null, modules: m.modules, ownLeadsOnly: m.ownLeadsOnly, joined: Boolean(m.userId) }));
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <SettingsHeader title="Team" description="Let other people run your dashboard with their own login. Payout details and withdrawals always stay with you." />
      {creator.isDemo ? (
        <p className="rounded-2xl border border-border bg-background p-6 text-sm text-muted-foreground">The demo school can&apos;t add team members.</p>
      ) : (
        <TeamManager members={members} modules={MODULES} />
      )}
    </div>
  );
}
