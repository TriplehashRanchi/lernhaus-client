import { requireCreator } from "@/lib/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user, creator } = await requireCreator("/dashboard/settings");
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>How you appear on your public page.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-sm sm:grid-cols-[140px_1fr]">
            <dt className="text-muted-foreground">Display name</dt>
            <dd>{creator.displayName}</dd>
            <dt className="text-muted-foreground">Page link</dt>
            <dd>/c/{creator.slug}</dd>
            <dt className="text-muted-foreground">Email</dt>
            <dd>{user.email}</dd>
            <dt className="text-muted-foreground">Phone</dt>
            <dd>{user.phone ?? "Not added"}</dd>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Razorpay</CardTitle>
          <CardDescription>
            Connect your own Razorpay account to accept payments. This is added in the payments milestone.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
