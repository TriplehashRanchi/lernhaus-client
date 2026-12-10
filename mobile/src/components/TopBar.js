import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useRouter } from "expo-router";
import { colors } from "@/theme";

// The bar at the top of the course and lesson screens: a back arrow and a title. `center` puts the title in the middle.
export function TopBar({ title, subtitle, onBack, center = true }) {
  const router = useRouter();
  return (
    <View style={styles.bar}>
      <Pressable onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace("/courses")))} style={styles.back} accessibilityLabel="Back" hitSlop={8}>
        <Text style={styles.arrow}>‹</Text>
      </Pressable>
      <View style={[{ flex: 1 }, center && { alignItems: "center" }]}>
        {subtitle ? (
          <Text style={styles.sub} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>
      {/* As wide as the back button, so a centred title sits in the true middle of the bar. */}
      {center ? <View style={styles.back} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: colors.border },
  back: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  arrow: { fontSize: 34, lineHeight: 36, color: colors.text, marginTop: -4 },
  sub: { fontSize: 12, color: colors.muted },
  title: { fontSize: 16, fontWeight: "600", color: colors.text },
});
