import { View } from "react-native";
import { HeaderActions } from "@/components/HeaderActions";
import { Text } from "@/components/Text";
import { createStyles } from "@/theme";

// The bar at the top of the main tabs (Courses, Storefront, Menu): the page's name, then notifications and the account
// menu, the same as on the Community tab.
export function AppHeader({ title }) {
  const styles = useStyles();
  return (
    <View style={styles.bar}>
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
