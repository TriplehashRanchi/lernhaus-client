import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HeaderActions } from "@/components/HeaderActions";
import { Text } from "@/components/Text";
import { createStyles } from "@/theme";

// The bar at the top of the main tabs (Courses, Storefront, Menu): the page's name, then notifications and the account
// menu, the same as on the Community tab.
export function AppHeader({ title }) {
  const styles = useStyles();
  // The header reaches up behind the status bar, so the top of the phone is one bar in the header's colour.
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + 8 }]}>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <HeaderActions />
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  bar: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.card },
  title: { flex: 1, fontSize: 18, fontWeight: "700", color: colors.text },
}));
