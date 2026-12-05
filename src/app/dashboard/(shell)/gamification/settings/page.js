import { requireModule } from "@/lib/auth";
import { getSettings, listCourses } from "@/lib/gamification";
import { GamificationSettings } from "@/components/gamification/settings";

export const metadata = { title: "Gamification settings" };

export default async function GamificationSettingsPage() {
  const { creator } = await requireModule("gamification", "/dashboard/gamification/settings");
  const [courses, settings] = await Promise.all([listCourses(creator.id), getSettings(creator.id)]);
  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Gamification Settings</h1>
      <GamificationSettings courses={courses} showLeaderboard={settings.showLeaderboard} />
    </div>
  );
}
