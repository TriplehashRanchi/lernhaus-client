import { requireModule } from "@/lib/auth";
import { getSettings, listBadges } from "@/lib/gamification";
import { BadgeList } from "@/components/gamification/badges";

export const metadata = { title: "Badges" };

export default async function BadgesPage() {
  const { creator } = await requireModule("gamification", "/dashboard/gamification/badges");
  const [badges, settings] = await Promise.all([listBadges(creator.id), getSettings(creator.id)]);
  return (
    <div className="mx-auto max-w-7xl">
      <BadgeList badges={badges} pointName={settings.pointName} />
    </div>
  );
}
