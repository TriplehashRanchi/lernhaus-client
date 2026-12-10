import { ActivityIndicator, Pressable, StyleSheet } from "react-native";
import { Text } from "@/components/Text";
import { colors } from "@/theme";

// A wide button. `variant="soft"` is the quiet one (orange text on a light orange background).
export function Button({ title, onPress, loading = false, disabled = false, variant = "solid", family }) {
  const off = disabled || loading;
  const soft = variant === "soft";
  return (
    <Pressable
      accessibilityRole="button"
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.base, soft ? styles.soft : styles.solid, off && styles.off, pressed && !off && { opacity: 0.85 }]}
    >
      {loading ? <ActivityIndicator color={soft ? colors.brand700 : "#fff"} /> : <Text family={family} style={[styles.text, soft && { color: colors.brand700 }]}>{title}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { height: 52, borderRadius: 8, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  solid: { backgroundColor: colors.brand600 },
  soft: { backgroundColor: colors.brand50 },
  off: { opacity: 0.55 },
  text: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
