import { requireModule } from "@/lib/auth";
import { getSettings } from "@/lib/gamification";
import { PointsForm } from "@/components/gamification/points-form";

export const metadata = { title: "Points" };

export default async function PointsPage() {
  const { creator } = await requireModule("gamification", "/dashboard/gamification");
  const settings = await getSettings(creator.id);
  return (
    <div className="mx-auto max-w-7xl">
      <PointsForm settings={settings} />
    </div>
  );
}
