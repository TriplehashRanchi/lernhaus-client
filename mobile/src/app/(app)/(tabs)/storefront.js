import { View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { ComingSoon } from "@/components/ComingSoon";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/lib/auth";
import { SITE_URL } from "@/lib/config";
import { colors } from "@/theme";

// Tapping the Storefront tab opens the website straight away (see the tab bar); this page only shows if the app lands
// here some other way.
export default function Storefront() {
  const { features } = useAuth();
  const slug = features?.storefrontSlug;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top"]}>
      <AppHeader title="Storefront" />
      <ComingSoon icon="storefront-outline" title="Storefront" text="Your school's storefront opens on the website." />
      {slug ? (
        <View style={{ padding: 24 }}>
          <Button title="Open storefront" onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/c/${encodeURIComponent(slug)}`)} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}
