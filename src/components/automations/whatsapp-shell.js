import Link from "next/link";
import { WhatsappComingSoon } from "@/components/automations/whatsapp-coming-soon";

// What a WhatsApp page shows until WhatsApp is switched on for this deployment (and always for the demo school).
export function WhatsappOff({ title }) {
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="sr-only">{title}</h1>
      <WhatsappComingSoon />
    </div>
  );
}

// Shown above the templates and the events while the school's number can't send.
export function ConnectNotice({ account }) {
  if (account?.status === "connected") return null;
  return (
    <p role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
      {account ? "Your WhatsApp number needs your attention. Nothing is sent until it is fixed." : "Connect your WhatsApp number to create templates and send messages."}
      <Link href="/dashboard/automations/whatsapp/account" className="font-semibold underline underline-offset-2">
        Account Management
      </Link>
    </p>
  );
}
