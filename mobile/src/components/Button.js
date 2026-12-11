import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/Text";
import { createStyles, useColors } from "@/theme";

// A wide button. `variant="soft"` is the quiet one (orange text on a light orange background). `icon` (an Ionicons name)
// goes before the text. `size="small"` is a shorter button with smaller text. While `loading`, the button dims and shows
// `loadingTitle` (default: the title with "…") instead of a spinner.
export function Button({ title, onPress, loading = false, disabled = false, variant = "solid", family, icon, size, loadingTitle }) {
  const colors = useColors();
  const styles = useStyles();
  const small = size === "small";
  const off = disabled || loading;
  const soft = variant === "soft";
  return (
    <Pressable
      accessibilityRole="button"
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.base, small && styles.small, soft ? styles.soft : styles.solid, off && styles.off, pressed && !off && { opacity: 0.85 }]}
    >
      <View style={styles.row}>
        {icon && !loading ? <Ionicons name={icon} size={small ? 16 : 18} color={soft ? colors.brand700 : colors.onBrand} /> : null}
        <Text family={family} style={[styles.text, small && styles.smallText, soft && { color: colors.brand700 }]}>
          {loading ? (loadingTitle ?? `${title}…`) : title}
        </Text>
      </View>
    </Pressable>
  );
}

const useStyles = createStyles((colors) => ({
  base: { height: 52, borderRadius: 8, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  small: { height: 40, paddingHorizontal: 16 },
  smallText: { fontSize: 14.5 },
  solid: { backgroundColor: colors.brand600 },
  soft: { backgroundColor: colors.brand50 },
  off: { opacity: 0.55 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  text: { color: colors.onBrand, fontSize: 16, fontWeight: "600" },
}));
