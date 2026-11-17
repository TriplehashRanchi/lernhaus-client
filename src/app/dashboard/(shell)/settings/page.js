import { headers } from "next/headers";
import { requireCreator } from "@/lib/auth";
import { keyMode } from "@/lib/razorpay";
import { ProfileForm } from "@/components/settings/profile-form";
import { RazorpayForm } from "@/components/settings/razorpay-form";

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

  // Where Razorpay should send payment confirmations for this creator.
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const webhookUrl = `${proto}://${host}/api/webhooks/razorpay/${creator.id}`;

  // Only plain values go to the client. The encrypted secrets never leave the server.
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>

      <Section title="Profile" description="How you appear on your public page.">
        <ProfileForm displayName={creator.displayName} slug={creator.slug} bio={creator.bio} avatarUrl={creator.avatarUrl} />
      </Section>

      <Section
        title="Razorpay"
        description="Connect your own Razorpay account. Payments go straight to you, and we never hold your money."
      >
        <RazorpayForm
          keyId={creator.razorpayKeyId ?? null}
          hasSecret={Boolean(creator.razorpayKeySecret)}
          hasWebhook={Boolean(creator.razorpayWebhookSecret)}
          mode={creator.razorpayKeyId ? keyMode(creator.razorpayKeyId) : null}
          webhookUrl={webhookUrl}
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
