import Link from "next/link";
import { ArrowLeft } from "lucide-react";

// Pieces shared by the Settings pages: the heading with a way back to the Settings home, and the
// bordered card each form sits in.
export function SettingsHeader({ title, description }) {
  return (
    <div>
      <Link href="/dashboard/settings" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Settings
      </Link>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight">{title}</h1>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}

export function SettingsCard({ children }) {
  return <section className="overflow-hidden rounded-2xl border border-border bg-background">{children}</section>;
}
