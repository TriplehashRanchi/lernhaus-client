import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/Text";
import { colors } from "@/theme";

// A wide button. `variant="soft"` is the quiet one (orange text on a light orange background). `icon` (an Ionicons name)
// goes before the text.
export function Button({ title, onPress, loading = false, disabled = false, variant = "solid", family, icon }) {
  const off = disabled || loading;
  const soft = variant === "soft";
  return (
    <Pressable
      accessibilityRole="button"
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.base, soft ? styles.soft : styles.solid, off && styles.off, pressed && !off && { opacity: 0.85 }]}
    >
      {loading ? (
        <ActivityIndicator color={soft ? colors.brand700 : "#fff"} />
      ) : (
        <View style={styles.row}>
          {icon ? <Ionicons name={icon} size={18} color={soft ? colors.brand700 : "#fff"} /> : null}
          <Text family={family} style={[styles.text, soft && { color: colors.brand700 }]}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { height: 52, borderRadius: 8, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  solid: { backgroundColor: colors.brand600 },
  soft: { backgroundColor: colors.brand50 },
  off: { opacity: 0.55 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  text: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
