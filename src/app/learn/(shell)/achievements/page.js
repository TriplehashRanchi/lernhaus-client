import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Trophy } from "lucide-react";
import { requireStudent } from "@/lib/auth";
import { studentAchievements } from "@/lib/gamification";
import { PERIODS, periodFrom } from "@/lib/gamification-meta";
import { BadgeIcon, PointIcon } from "@/components/gamification/icons";
import { EmptyState } from "@/components/empty-state";
import Loading from "./loading";
import { cn } from "@/lib/utils";

export const metadata = { title: "Achievements" };

const number = (n) => n.toLocaleString("en-IN");

// A student's points, badges and rank, one block for each creator who switched gamification on.
async function Achievements({ searchParams }) {
  await connection(); // the session is per request
  const user = await requireStudent("/learn/achievements");
  const period = periodFrom((await searchParams)?.period);
  const blocks = await studentAchievements({ userId: user.id, period });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Achievements</h1>
      {blocks.length === 0 && <EmptyState icon={Trophy} title="Nothing to show yet" description="When one of your courses has points and badges switched on, you will see yours here." />}
      {blocks.map((b) => (
        <section key={b.creator.id} aria-label={b.creator.name} className="max-sm:space-y-3 sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border sm:bg-background">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-border px-4 py-4 sm:px-6 sm:py-5 max-sm:overflow-hidden max-sm:rounded-xl max-sm:border max-sm:bg-background">
            <h2 className="text-lg font-semibold">{b.creator.name}</h2>
            <div className="flex items-center gap-3 sm:gap-5">
              <p className="flex items-center gap-2">
                <PointIcon icon={b.pointIcon} />
                <span className="text-2xl font-semibold">{number(b.total)}</span>
                <span className="text-sm text-muted-foreground">{b.pointName}</span>
              </p>
              {b.rank != null && <p className="rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-700">Rank #{b.rank}</p>}
            </div>
          </div>

          {b.badges.length > 0 && (
            <ul className="grid grid-cols-3 gap-3 border-border px-4 py-4 sm:flex sm:flex-wrap sm:gap-4 sm:border-t sm:px-6 sm:py-5 max-sm:overflow-hidden max-sm:rounded-xl max-sm:border max-sm:bg-background">
              {b.badges.map((badge) => (
                <li key={badge.id} className="text-center sm:w-24">
                  <BadgeIcon icon={badge.icon} className={cn("mx-auto h-16 w-16", !badge.earned && "opacity-30 grayscale")} />
                  <p className="mt-2 break-words text-sm font-semibold">{badge.name}</p>
                  <p className="text-xs text-muted-foreground">{badge.earned ? "Earned" : `At ${number(badge.threshold)} ${b.pointName}`}</p>
                </li>
              ))}
            </ul>
          )}

          {b.leaderboard && (
            <div className="border-border sm:border-t max-sm:overflow-hidden max-sm:rounded-xl max-sm:border max-sm:bg-background">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-6">
                <h3 className="font-semibold">Leaderboard</h3>
                <nav aria-label="Period" className="flex gap-1 max-sm:-mx-1 max-sm:w-full max-sm:overflow-x-auto max-sm:px-1">
                  {PERIODS.map((p) => (
                    <Link
                      key={p.value}
                      href={p.value === "all" ? "/learn/achievements" : `/learn/achievements?period=${p.value}`}
                      aria-current={p.value === period ? "page" : undefined}
                      scroll={false}
                      className={cn("shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium", p.value === period ? "bg-primary text-white" : "text-muted-foreground hover:bg-muted")}
                    >
                      {p.label}
                    </Link>
                  ))}
                </nav>
              </div>
              {b.leaderboard.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-muted-foreground sm:px-6 sm:py-8">No one has points in this period yet.</p>
              ) : (
                <ol className="mt-3 divide-y divide-border border-t border-border">
                  {b.leaderboard.map((row, i) => (
                    <li key={i} className={cn("flex items-center gap-3 px-4 py-3 sm:gap-4 sm:px-6", row.me && "bg-brand-50")}>
                      <span className="w-8 text-sm font-bold text-muted-foreground">#{row.rank}</span>
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="truncate font-medium">{row.me ? `${row.name} (you)` : row.name}</span>
                        {row.badge && <BadgeIcon icon={row.badge.icon} className="h-6 w-6" />}
                      </span>
                      <span className="text-sm font-semibold">
                        {number(row.points)} {b.pointName}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

export default function AchievementsPage({ searchParams }) {
  return (
    <Suspense fallback={<Loading />}>
      <Achievements searchParams={searchParams} />
    </Suspense>
  );
}
