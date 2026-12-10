import Link from "next/link";
import { Flag } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { listReports } from "@/lib/moderation";
import { EmptyState } from "@/components/empty-state";
import { ReportCard } from "@/components/moderation/report-card";
import { cn } from "@/lib/utils";

export const metadata = { title: "Reports" };

// What students reported in the community: posts, comments and chat messages, each with the reasons given. The creator
// removes the content or dismisses the reports. "?show=done" lists the ones already handled.
export default async function ReportsPage({ searchParams }) {
  const { creator } = await requireModule("community", "/dashboard/community/reports");
  const done = (await searchParams)?.show === "done";
  const items = await listReports({ creatorId: creator.id, status: done ? "DONE" : "OPEN" });
  const tab = (active) => cn("rounded-full px-4 py-1.5 text-sm font-medium transition", active ? "bg-brand-50 font-semibold text-slate-900" : "text-muted-foreground hover:bg-muted");

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">Posts, comments and messages your students reported. Remove what breaks your rules, or dismiss the report.</p>
        </div>
        <nav aria-label="Show" className="flex gap-1">
          <Link href="/dashboard/community/reports" className={tab(!done)} aria-current={!done ? "page" : undefined}>
            Waiting
          </Link>
          <Link href="/dashboard/community/reports?show=done" className={tab(done)} aria-current={done ? "page" : undefined}>
            Handled
          </Link>
        </nav>
      </div>

      {items.length === 0 ? (
        <EmptyState icon={Flag} title={done ? "Nothing handled yet" : "No reports"} description={done ? "Reports you remove or dismiss show up here." : "When a student reports a post, comment or message, it shows up here for you to review."} />
      ) : (
        <ul className="space-y-4">
          {items.map((item) => (
            <li key={item.key}>
              <ReportCard item={JSON.parse(JSON.stringify(item))} done={done} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
