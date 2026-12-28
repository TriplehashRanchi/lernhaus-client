import Link from "next/link";
import { CalendarClock, ChevronRight, KeyRound, LogOut, MessageCircle, UserCircle, UsersRound, Video, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { accountStatusLabel } from "@/lib/payout-details";
import { hasModule } from "@/lib/team";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { isAcademy } from "@/lib/site";
import { whatsappOn } from "@/lib/whatsapp";
import { getHashcalAccount, hashcalOn } from "@/lib/hashcal-account";

export const metadata = { title: "Settings" };

function initials(name) {
  return (name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

// One card of the Settings home: an icon, a title with an arrow, and a line of explanation.
function SettingsLink({ href, icon: Icon, title, description, badge }) {
  return (
    <Link
      href={href}
      className="group flex flex-col rounded-2xl border border-border bg-background p-7 transition hover:border-slate-300 hover:shadow-sm"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-800">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="mt-5 flex items-center justify-between gap-2">
        <span className="text-xl font-semibold tracking-tight">{title}</span>
        <ChevronRight className="h-5 w-5 shrink-0 text-slate-700 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </span>
      <span className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{description}</span>
      {badge && <span className={cn("mt-4 inline-block self-start rounded-full px-3 py-1 text-xs font-semibold", badge.cls)}>{badge.text}</span>}
    </Link>
  );
}

const PAYOUT_BADGE = {
  PENDING: { text: accountStatusLabel.PENDING, cls: "bg-amber-100 text-amber-800" },
  VERIFIED: { text: accountStatusLabel.VERIFIED, cls: "bg-green-100 text-green-800" },
  REJECTED: { text: accountStatusLabel.REJECTED, cls: "bg-red-100 text-red-700" },
};

export default async function SettingsPage() {
  const { user, creator, member } = await requireCreator("/dashboard/settings");
  // A team member sees themselves here, not the school, and none of the owner-only settings.
  const account = member ? null : await db.payoutAccount.findUnique({ where: { creatorId: creator.id }, select: { status: true } });
  const zoom = hasModule(member, "workshops") ? await db.zoomAccount.findUnique({ where: { creatorId: creator.id }, select: { zoomEmail: true } }) : null;
  // WhatsApp: only where it is switched on for this deployment, and never for the demo school.
  const showWhatsapp = whatsappOn() && !creator.isDemo && hasModule(member, "automations");
  const whatsapp = showWhatsapp ? await db.whatsappAccount.findUnique({ where: { creatorId: creator.id }, select: { status: true } }) : null;
  const showHashcal = hashcalOn() && !creator.isDemo && hasModule(member, "bookings");
  const hashcal = showHashcal ? await getHashcalAccount(creator.id) : null;
  const shownName = member ? user.name || user.email : creator.displayName || user.name;
  const shownAvatar = member ? user.avatarUrl : creator.avatarUrl;
  const firstName = (shownName || "there").trim().split(/\s+/)[0];

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="sr-only">Settings</h1>

      <section aria-label="You" className="flex w-full max-w-md items-center justify-between gap-4 rounded-2xl border border-border bg-background px-8 py-7">
        <p className="min-w-0 text-4xl font-semibold leading-tight tracking-tight">
          Hello,
          <span className="block truncate">{firstName}</span>
        </p>
        <Avatar className="size-24 shrink-0">
          {shownAvatar && <AvatarImage src={shownAvatar} alt="" />}
          <AvatarFallback className="bg-brand-100 text-3xl font-semibold text-brand-700">{initials(shownName)}</AvatarFallback>
        </Avatar>
      </section>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {member && (
          <SettingsLink href="/dashboard/settings/me" icon={UserCircle} title="Personal information" description="Update your name and photo" />
        )}
        {hasModule(member, "storefront") && (
          <SettingsLink
            href="/dashboard/settings/profile"
            icon={UserCircle}
            title={member ? "School profile" : "Personal information"}
            description={member ? `The name, page link, bio and photo of ${creator.displayName}` : "Update your name, page link, bio and photo"}
          />
        )}
        {!member && !isAcademy() && (
          <SettingsLink
            href="/dashboard/settings/payout"
            icon={Wallet}
            title="Payment details"
            description="Manage the bank account or UPI where you get paid"
            badge={account ? PAYOUT_BADGE[account.status] : { text: "Not added yet", cls: "bg-slate-100 text-slate-600" }}
          />
        )}
        {!member && (
          <SettingsLink
            href="/dashboard/settings/team"
            icon={UsersRound}
            title="Team"
            description="Let other people run your dashboard, and choose what each of them can use"
          />
        )}
        {hasModule(member, "workshops") && (
          <SettingsLink
            href="/dashboard/settings/zoom"
            icon={Video}
            title="Zoom"
            description="Connect your Zoom account to host workshops on in-built Zoom meetings and webinars"
            badge={zoom ? { text: "Connected", cls: "bg-green-100 text-green-800" } : { text: "Not connected", cls: "bg-slate-100 text-slate-600" }}
          />
        )}
        {showHashcal && (
          <SettingsLink
            href="/dashboard/settings/hashcal"
            icon={CalendarClock}
            title="HashCal"
            description="Connect HashCal to manage your booking pages and bookings here"
            badge={hashcal ? { text: "Connected", cls: "bg-green-100 text-green-800" } : { text: "Not connected", cls: "bg-slate-100 text-slate-600" }}
          />
        )}
        {showWhatsapp && (
          <SettingsLink
            href="/dashboard/automations/whatsapp/account"
            icon={MessageCircle}
            title="WhatsApp"
            description="Connect your WhatsApp number to send automatic messages to your students"
            badge={
              whatsapp?.status === "connected"
                ? { text: "Connected", cls: "bg-green-100 text-green-800" }
                : whatsapp
                  ? { text: "Needs attention", cls: "bg-amber-100 text-amber-800" }
                  : { text: "Not connected", cls: "bg-slate-100 text-slate-600" }
            }
          />
        )}
        <SettingsLink
          href="/dashboard/settings/account"
          icon={KeyRound}
          title="Update number/email"
          description="View and update your registered phone number and email"
        />
      </div>

      <form action="/auth/signout" method="post" className="mt-12 flex justify-center">
        <button
          type="submit"
          className="flex h-14 w-full max-w-md items-center justify-center gap-2 rounded-xl bg-red-50 text-lg font-semibold text-red-600 transition hover:bg-red-100"
        >
          <LogOut className="h-5 w-5" aria-hidden /> Logout
        </button>
      </form>
    </div>
  );
}
