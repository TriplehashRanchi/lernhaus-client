import { useState } from "react";
import { useRouter } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import * as WebBrowser from "expo-web-browser";
import { MoreSheet } from "@/components/MoreSheet";
import { TabBar } from "@/components/TabBar";
import { useAuth } from "@/lib/auth";
import { SITE_URL } from "@/lib/config";
import { colors } from "@/theme";

// The bar at the bottom of the main pages: Community (the first page), Courses, Storefront (only for a student who has
// a school's course, like on the website) and Menu, which opens the "More" sheet with the other pages.
export default function TabsLayout() {
  const router = useRouter();
  const { features, signOut } = useAuth();
  const slug = features?.storefrontSlug;
  const [more, setMore] = useState(false);

  const tabs = {
    index: { label: "Community", icon: "people-outline", iconOn: "people" },
    courses: { label: "Courses", icon: "school-outline", iconOn: "school" },
    storefront: { label: "Storefront", icon: "storefront-outline", iconOn: "storefront", hidden: !slug },
    menu: { label: "Menu", icon: "grid-outline", iconOn: "grid" },
  };
  const items = [
    { label: "Certificates", icon: "ribbon-outline", onPress: () => router.push("/certificates") },
    { label: "Achievements", icon: "trophy-outline", onPress: () => router.push("/achievements") },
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
        <Tabs.Screen
          name="storefront"
          options={{ href: slug ? undefined : null }}
          listeners={{
            // The storefront is a page of the website: it opens in the browser, the student stays where they were.
            tabPress: (e) => {
              e.preventDefault();
              if (slug) WebBrowser.openBrowserAsync(`${SITE_URL}/c/${encodeURIComponent(slug)}`);
            },
          }}
        />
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
      <MoreSheet open={more} onClose={() => setMore(false)} items={items} onSignOut={signOut} />
    </>
  );
}
