import { useState } from "react";
import { useRouter } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import * as WebBrowser from "expo-web-browser";
import { MoreSheet } from "@/components/MoreSheet";
import { useModeration } from "@/components/community/ReportSheet";
import { TabBar } from "@/components/TabBar";
import { useAuth } from "@/lib/auth";
import { SITE_URL } from "@/lib/config";
import { useColors } from "@/theme";

// The bar at the bottom of the main pages: Community (the first page), Courses, Achievements and Menu, which opens the
// "More" sheet with the other pages. The Storefront (only for a student who has a school's course, like on the website)
// is in that sheet; it is a page of the website, so it opens in the browser and the student stays where they were.
export default function TabsLayout() {
  const colors = useColors();
  const router = useRouter();
  const { features, signOut } = useAuth();
  const slug = features?.storefrontSlug;
  const [more, setMore] = useState(false);
  const mod = useModeration();
  const askLogout = () => mod.confirm({
    title: "Log out?",
    message: "You will need a new code from your email to sign in again.",
    icon: "log-out-outline",
    action: "Log out",
    onConfirm: signOut,
  });

  const tabs = {
    index: { label: "Community", icon: "people-outline", iconOn: "people" },
    courses: { label: "Courses", icon: "school-outline", iconOn: "school" },
    achievements: { label: "Achievements", icon: "trophy-outline", iconOn: "trophy" },
    menu: { label: "Menu", icon: "grid-outline", iconOn: "grid" },
  };
  const items = [
    { label: "Certificates", icon: "ribbon-outline", onPress: () => router.push("/certificates") },
    ...(slug
      ? [{ label: "Storefront", icon: "storefront-outline", onPress: () => WebBrowser.openBrowserAsync(`${SITE_URL}/c/${encodeURIComponent(slug)}`) }]
      : []),
    ...(features?.isAffiliate ? [{ label: "Affiliate", icon: "people-circle-outline", onPress: () => router.push("/affiliate") }] : []),
  ];

  return (
    <>
      <Tabs
        tabBar={(props) => <TabBar {...props} tabs={tabs} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.surface } }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="courses" />
        <Tabs.Screen name="achievements" />
        <Tabs.Screen
          name="menu"
          listeners={{
            tabPress: (e) => {
              e.preventDefault();
              setMore(true);
            },
          }}
        />
      </Tabs>
      <MoreSheet open={more} onClose={() => setMore(false)} items={items} onSignOut={askLogout} />
      {mod.sheets}
    </>
  );
}
