import { requireModule } from "@/lib/auth";
import { getSettings, leaderboard } from "@/lib/gamification";
import { periodFrom } from "@/lib/gamification-meta";
import { Leaderboard } from "@/components/gamification/leaderboard";

export const metadata = { title: "Leaderboard" };

export default async function LeaderboardPage({ searchParams }) {
  const { creator } = await requireModule("gamification", "/dashboard/gamification/leaderboard");
  const period = periodFrom((await searchParams)?.period);
  const [rows, settings] = await Promise.all([leaderboard({ creatorId: creator.id, period }), getSettings(creator.id)]);
  return (
    <div className="mx-auto max-w-7xl">
      <Leaderboard key={period} rows={rows} period={period} pointName={settings.pointName} pointIcon={settings.pointIcon} />
    </div>
  );
}
